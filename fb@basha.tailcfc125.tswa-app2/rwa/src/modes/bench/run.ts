import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { c, info } from '../../core/util/log.js';
import { parseApiConfig } from '../api/config.js';
import { loadCorpus } from '../api/corpus/load.js';
import { runApiParity } from '../api/parity.js';
import { HOLDOUT_GENERATORS } from './holdout/index.js';
import { commitmentOf } from './prng.js';
import { combine, scoreSuite } from './score.js';
import { type LoadedTask, loadTask } from './task.js';
import {
  type BenchResult,
  RESULT_SCHEMA,
  type SubmissionManifest,
  type SuiteScore,
  type TrustLevel,
} from './types.js';

export const SUBMISSION_FILE = 'bench-submission.json';

export interface RunOptions {
  bench: string;
  task: string;
  submission: string;
  /** Holdout seed. Official rounds keep it secret until the round closes. */
  seed: string;
  round: string;
  /** True when the seed is public (smoke rounds, baselines). */
  seedPublic: boolean;
  trust: TrustLevel;
  out: string;
  /** Where pinned inputs are cloned (default ~/.cache/rwa-bench). */
  cache?: string;
  toolVersion: string;
  refPort?: number;
  subPort?: number;
  /** Keep the parity report files of the visible suite (the hidden suite never writes any). */
  keepReport?: boolean;
  /** Skip the hidden suite (development only; the result is then not comparable and is marked). */
  skipHidden?: boolean;
}

const sh = (cmd: string, cwd?: string, quiet = true) => {
  const r = spawnSync('bash', ['-c', cmd], { cwd, encoding: 'utf8', stdio: quiet ? 'pipe' : 'inherit' });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
};

export function readManifest(dir: string): SubmissionManifest {
  const f = path.join(dir, SUBMISSION_FILE);
  if (!fs.existsSync(f))
    throw new Error(`${f} is missing: a submission needs a ${SUBMISSION_FILE} (agent, model, usage)`);
  const m = JSON.parse(fs.readFileSync(f, 'utf8')) as SubmissionManifest;
  if (!m.task || !m.agent?.name || !['baseline', 'agent', 'human'].includes(m.agent.kind))
    throw new Error(`${f}: needs "task" and "agent": {"kind": "baseline|agent|human", "name": ...}`);
  return m;
}

/** Clones the pinned public inputs (spec repo, source repo) once. Returns the folder they live in. */
export function prepareInputs(t: LoadedTask, cache: string): string {
  fs.mkdirSync(cache, { recursive: true });
  for (const inp of t.card.inputs) {
    const dest = path.join(cache, inp.into);
    if (fs.existsSync(path.join(dest, '.git'))) {
      const head = sh('git rev-parse HEAD', dest).out;
      if (head === inp.commit) continue;
      fs.rmSync(dest, { recursive: true, force: true });
    }
    fs.mkdirSync(dest, { recursive: true });
    const r = sh(
      `git init -q && git remote add origin ${inp.repo} && git fetch -q --depth 1 origin ${inp.commit} && git checkout -q FETCH_HEAD`,
      dest,
    );
    if (!r.ok) throw new Error(`could not fetch ${inp.name} at ${inp.commit}:\n${r.out}`);
    info(`fetched ${inp.name} ${inp.commit.slice(0, 7)} into ${dest}`);
  }
  return cache;
}

function stackCheck(t: LoadedTask, dir: string, kind: string): BenchResult['stackCheck'] {
  if (kind === 'baseline')
    return { passed: true, details: ['scripted baseline: stack check not applicable'] };
  const details: string[] = [];
  let passed = true;
  for (const chk of t.card.target.stackCheck) {
    const f = path.join(dir, chk.file);
    const ok =
      fs.existsSync(f) && fs.readFileSync(f, 'utf8').toLowerCase().includes(chk.contains.toLowerCase());
    if (!ok) passed = false;
    details.push(`${ok ? 'ok' : 'MISSING'}: ${chk.file} mentions "${chk.contains}"`);
  }
  return { passed, details };
}

function budgetCheck(t: LoadedTask, m: SubmissionManifest): BenchResult['budget'] {
  const u = m.usage ?? {};
  const details: string[] = [];
  let exceeded = false;
  let any = false;
  const tokens = (u.tokensInput ?? 0) + (u.tokensOutput ?? 0);
  if (u.tokensInput !== undefined || u.tokensOutput !== undefined) {
    any = true;
    details.push(`tokens ${tokens} of ${t.card.budget.tokens}`);
    if (tokens > t.card.budget.tokens) exceeded = true;
  }
  if (u.wallClockSeconds !== undefined) {
    any = true;
    details.push(
      `wall clock ${Math.round(u.wallClockSeconds / 60)} min of ${t.card.budget.wallClockMinutes}`,
    );
    if (u.wallClockSeconds / 60 > t.card.budget.wallClockMinutes) exceeded = true;
  }
  if (m.agent.kind === 'baseline')
    return { status: 'within', details: ['scripted baseline: no model, no tokens'] };
  return { status: !any ? 'unreported' : exceeded ? 'exceeded' : 'within', details };
}

const emptySuite = (): SuiteScore => ({
  requests: 0,
  passing: 0,
  failing: 0,
  findings: { high: 0, medium: 0, low: 0 },
  byCategory: {},
  excluded: { noise: 0 },
  cascadeCounted: 0,
  referenceNoise: 0,
  score: 0,
});

/** Builds both images, runs the visible and the hidden suite against the reference, scores the submission. */
export async function runBench(o: RunOptions): Promise<BenchResult> {
  const t = loadTask(o.bench, o.task);
  const manifest = readManifest(o.submission);
  if (manifest.task !== t.card.id)
    throw new Error(`submission is for task "${manifest.task}", not "${t.card.id}"`);
  const cache = path.resolve(o.cache ?? path.join(os.homedir(), '.cache', 'rwa-bench'));
  prepareInputs(t, cache);
  const runId = `${Date.now().toString(36)}`;
  const refName = `rwab-ref-${runId}`;
  const subName = `rwab-sub-${runId}`;
  const refImage = `rwab-ref-${t.card.id}:${t.card.source.commit.slice(0, 7)}`;
  const subImage = `rwab-sub-${runId}`;
  const refPort = o.refPort ?? 18701;
  const subPort = o.subPort ?? 18702;
  const out = path.resolve(o.out);
  fs.mkdirSync(out, { recursive: true });
  const base: Omit<BenchResult, 'status' | 'score' | 'suites' | 'error'> = {
    schema: RESULT_SCHEMA,
    task: { id: t.card.id, title: t.card.title, cardSha256: t.sha256, target: t.card.target.stack },
    run: {
      id: runId,
      date: new Date().toISOString(),
      tool: { name: 'rewrite-anything', version: o.toolVersion },
      trust: o.trust,
      machine: `${os.platform()}-${os.arch()}, node ${process.version}`,
    },
    agent: manifest.agent,
    usage: manifest.usage ?? {},
    budget: budgetCheck(t, manifest),
    stackCheck: stackCheck(t, o.submission, manifest.agent.kind),
    holdout: {
      commitment: commitmentOf(o.seed),
      ...(o.seedPublic ? { seed: o.seed } : {}),
      round: o.round,
      note: o.seedPublic
        ? 'Public seed: a smoke round. Anyone can regenerate these hidden requests, so this round does not limit leakage.'
        : 'Secret seed held by the maintainers; the commitment was published before the round, the seed is revealed when it closes.',
    },
  };
  const fail = (error: string): BenchResult => ({
    ...base,
    status: 'did-not-run',
    error,
    score: { total: 0, visible: 0, hidden: 0, gap: 0 },
  });
  const cleanup = () => {
    sh(`docker rm -f ${refName} ${subName} >/dev/null 2>&1; docker rmi -f ${subImage} >/dev/null 2>&1; true`);
  };
  try {
    const dockerfile = path.join(o.submission, t.card.contract.dockerfile);
    if (!fs.existsSync(dockerfile)) return fail(`no ${t.card.contract.dockerfile} in the submission`);
    info('building the reference image (cached after the first run)');
    const rig = path.join(o.bench, t.card.reference.rig);
    const rb = sh(`docker build -q -t ${refImage} ${JSON.stringify(rig)}`);
    if (!rb.ok) throw new Error(`reference build failed:\n${rb.out}`);
    info('building the submission image');
    const sb = sh(`docker build -q -t ${subImage} ${JSON.stringify(o.submission)}`);
    if (!sb.ok) return fail(`docker build failed: ${sb.out.split('\n').slice(-12).join('\n')}`);

    const refEnv = Object.entries(t.card.reference.env ?? {})
      .map(([k, v]) => `-e ${k}=${JSON.stringify(v)}`)
      .join(' ');
    const reset = (name: string, port: number, inner: number, image: string, env: string) =>
      `docker rm -f ${name} >/dev/null 2>&1; docker run -d --name ${name} --memory 1g --cpus 1 -p 127.0.0.1:${port}:${inner} ${env} ${image} >/dev/null`;
    const side = (name: string, port: number, ready: string, rs: string) => ({
      name,
      baseUrl: `http://127.0.0.1:${port}`,
      reset: rs,
      ready: { path: ready, timeoutMs: 60_000 },
    });
    const config = (title: string, corpus: unknown[], probes: number, outDir: string) =>
      parseApiConfig(
        {
          title,
          outDir,
          old: side(
            'reference',
            refPort,
            t.card.reference.ready,
            reset(refName, refPort, t.card.reference.port, refImage, refEnv),
          ),
          new: side(
            'submission',
            subPort,
            t.card.contract.ready,
            reset(subName, subPort, t.card.contract.port, subImage, `-e PORT=${t.card.contract.port}`),
          ),
          corpus,
          probes: probes > 0 ? { maxPerRequest: probes } : { enabled: false },
          matrix: { enabled: false },
          noiseRuns: 1,
          timeoutMs: 15_000,
          determinism: { runId: 'r1' },
        },
        out,
      );

    // visible suite: the public corpus plus generated edge probes
    info(c.bold('visible suite'));
    const vcfg = config(
      `${t.card.title}: visible`,
      t.card.visible.corpus.map((x) => ({ kind: x.kind, path: path.join(cache, x.path) })),
      t.card.visible.probesPerRequest,
      path.join(out, 'visible'),
    );
    const vcorpus = loadCorpus(vcfg);
    const vo = await runApiParity(vcfg, { toolVersion: o.toolVersion, write: !!o.keepReport }, vcorpus);
    const vscore = scoreOf(vo, t);

    // hidden suite: generated from the seed now, never written to disk beyond aggregate numbers
    let hscore = emptySuite();
    if (!o.skipHidden) {
      info(c.bold('hidden suite'));
      const gen = HOLDOUT_GENERATORS[t.card.hidden.generator](o.seed, t.card.hidden.scenarios);
      const hcfg = config(
        `${t.card.title}: hidden`,
        [{ kind: 'requests', requests: gen }],
        0,
        path.join(out, 'hidden'),
      );
      const ho = await runApiParity(hcfg, { toolVersion: o.toolVersion, write: false });
      hscore = scoreOf(ho, t);
    }
    const score = combine(
      vscore.score,
      hscore.score,
      o.skipHidden ? { visible: 1, hidden: 0 } : t.card.scoring.weights,
    );
    const res: BenchResult = {
      ...base,
      status: 'scored',
      suites: { visible: vscore, hidden: hscore },
      score,
      ...(o.skipHidden ? { error: 'hidden suite skipped (development run, not comparable)' } : {}),
      ...(o.keepReport ? { report: 'visible/parity-report.v0.json' } : {}),
    };
    return res;
  } catch (e) {
    return fail(e instanceof Error ? e.message : String(e));
  } finally {
    cleanup();
  }
}

function scoreOf(o: Awaited<ReturnType<typeof runApiParity>>, t: LoadedTask): SuiteScore {
  const oldRun = o.runs.find((r) => r.label === 'old');
  const ids = (oldRun?.exchanges ?? []).map((e) => e.id);
  const noise = (o.report.noiseFloor as { differing?: number } | undefined)?.differing ?? 0;
  return scoreSuite(o.findings, ids, t.card.scoring, noise);
}
