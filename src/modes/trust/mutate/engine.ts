import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { c, info } from '../../../core/util/log.js';
import { digestTree, materialise, operatorsOf, planMutants } from './plan.js';
import type { Judged, ProofRunner } from './runner.js';
import { ApiRunner, findApiProof } from './runner-api.js';
import { findWebProof, WebRunner } from './runner-web.js';
import type { Family, Mutant, MutantResult, MutateReport } from './types.js';

export const REPORT_SCHEMA = 'rwa.source-mutants/0' as const;

/** The hand-written reason for each miss: docs/trust/source-mutants-notes.json, keyed pack then mutant id. */
export type Notes = Record<string, Record<string, { file: string; class: string; text: string }>>;

export const MISS_CLASSES: Record<string, string> = {
  'corpus-gap': 'the proof never sends a request or captures a state that reaches the changed code',
  'comparator-gap': 'the proof reaches the changed code but its comparison does not look at what changed',
  equivalent: 'the change cannot be seen from outside (the program behaves the same)',
  'not-rendered': 'no captured state shows the change',
};

/** Which runner a pack uses, from its manifest. */
export function familyOf(root: string, pack: string): Family {
  const f = path.join(root, 'packs', pack, 'pack.yaml');
  if (!fs.existsSync(f)) throw new Error(`no pack "${pack}" (packs/${pack}/pack.yaml)`);
  const text = fs.readFileSync(f, 'utf8');
  const mode = /^mode:\s*(\w+)/m.exec(text)?.[1];
  const driver = /^driver:\s*(\w+)/m.exec(text)?.[1];
  if (mode === 'api') return 'api';
  if (mode === 'app' && driver === 'web') return 'web';
  throw new Error(
    `pack ${pack}: source mutants cover API packs and web packs (mode ${mode}, driver ${driver ?? '-'}) so far`,
  );
}

/** The port folder of a pack's proof, without starting anything. */
export function portOf(root: string, pack: string): { family: Family; portDir: string; proof: string } {
  const family = familyOf(root, pack);
  if (family === 'api') {
    const f = findApiProof(root, pack);
    if (!f) throw new Error(`pack ${pack}: no examples/*/proof.json names it`);
    return { family, portDir: path.join(f.dir, f.proof.portDir), proof: path.relative(root, f.dir) };
  }
  const f = findWebProof(root, pack);
  if (!f) throw new Error(`pack ${pack}: no web-proof.json under packs/${pack}/examples`);
  return { family, portDir: path.join(f.dir, f.proof.portDir), proof: path.relative(root, f.dir) };
}

export interface MutateOptions {
  root: string;
  pack: string;
  perOperator?: number;
  only?: string[];
  limit?: number;
  proofArgs?: string[];
  work?: string;
  /** Reuse results of mutants already judged in `work` (a run that was interrupted). */
  resume?: boolean;
  /** `i/n`: judge every n-th mutant of the plan, starting at the i-th (0-based). */
  shard?: string;
  /** Mutants judged per wait for a heavy slot (default 1). */
  batch?: number;
  keep?: boolean;
  notes?: Notes;
}

const sameSite = (a: Mutant, b: Pick<MutantResult, 'id' | 'file' | 'line' | 'before' | 'after'>) =>
  a.id === b.id && a.file === b.file && a.line === b.line && a.before === b.before && a.after === b.after;

export function applyNotes(r: MutantResult, pack: string, notes?: Notes, observable?: boolean): void {
  if (r.outcome !== 'missed') return;
  const n = notes?.[pack]?.[r.id];
  if (n && n.file === r.file) r.why = { class: n.class, text: n.text };
  else if (observable === false)
    r.why = {
      class: 'not-rendered',
      text: "No captured state shows this change: every screenshot and every element tree is identical to the clean port's.",
    };
}

/** Runs the plan against the pack's own proof. Needs Docker (api) or Chrome (web); see docs/trust-source-mutants.md. */
export function runMutation(o: MutateOptions): MutateReport {
  const { family, portDir, proof } = portOf(o.root, o.pack);
  const digestBefore = digestTree(portDir);
  const whole = planMutants(portDir, {
    family,
    pack: o.pack,
    perOperator: o.perOperator,
    only: o.only,
    limit: o.limit,
  });
  const sh = o.shard ? /^(\d+)\/(\d+)$/.exec(o.shard) : null;
  if (o.shard && (!sh || Number(sh[1]) >= Number(sh[2])))
    throw new Error('--shard must be i/n with 0 <= i < n');
  const plan = sh ? whole.filter((_, k) => k % Number(sh[2]) === Number(sh[1])) : whole;
  if (!plan.length) throw new Error(`no source mutants found in ${portDir}`);
  const work = path.resolve(o.work ?? fs.mkdtempSync(path.join(os.tmpdir(), `rwa-mutants-${o.pack}-`)));
  fs.mkdirSync(path.join(work, 'results'), { recursive: true });
  let runner: ProofRunner;
  if (family === 'api') {
    const f = findApiProof(o.root, o.pack);
    if (!f) throw new Error('no proof folder');
    runner = new ApiRunner(o.root, f, work, o.proofArgs ?? []);
  } else {
    const f = findWebProof(o.root, o.pack);
    if (!f) throw new Error('no proof folder');
    runner = new WebRunner(o.root, f, work);
  }
  info(`${c.bold(o.pack)}: ${plan.length} mutants planned, work folder ${work}`);
  try {
    runner.prepare();
    const baseFile = path.join(work, 'results', '_baseline.json');
    let base: Judged;
    if (o.resume && fs.existsSync(baseFile)) base = JSON.parse(fs.readFileSync(baseFile, 'utf8'));
    else {
      base = runner.judge(portDir, 'baseline');
      fs.writeFileSync(baseFile, JSON.stringify(base));
    }
    info(`baseline: ${base.verdict} (${base.summary}, ${base.seconds}s)`);
    if (base.verdict !== 'pass')
      throw new Error(
        `the clean port does not pass its own proof (${base.summary}${base.note ? `; ${base.note}` : ''}); mutants would mean nothing`,
      );

    const results: MutantResult[] = [];
    // a batch waits for a heavy slot once (sh.ts); the default of 1 is the plain one-by-one order
    const batch = Math.max(1, o.batch ?? 1);
    const todo: { m: Mutant; file: string }[] = [];
    const done = new Map<string, MutantResult>();
    for (const m of plan) {
      const file = path.join(work, 'results', `${m.id}.json`);
      if (o.resume && fs.existsSync(file)) {
        const prev = JSON.parse(fs.readFileSync(file, 'utf8')) as MutantResult;
        if (sameSite(m, prev)) {
          done.set(m.id, prev);
          continue;
        }
      }
      todo.push({ m, file });
    }
    for (let i = 0; i < todo.length; i += batch) {
      const chunk = todo.slice(i, i + batch);
      const items = chunk.map(({ m }) => {
        const dir = path.join(work, 'mutants', m.id);
        fs.rmSync(dir, { recursive: true, force: true });
        materialise(portDir, dir, m);
        return { dir, label: m.id };
      });
      const judged = runner.judgeBatch(items);
      chunk.forEach(({ m, file }, k) => {
        const j = judged[k];
        if (!o.keep) fs.rmSync(items[k].dir, { recursive: true, force: true });
        const observable =
          family === 'web' && j.captureHashes && base.captureHashes
            ? Object.keys(base.captureHashes).some(
                (key) => base.captureHashes?.[key] !== j.captureHashes?.[key],
              )
            : undefined;
        const r: MutantResult = {
          id: m.id,
          operator: m.operator,
          rule: m.rule,
          file: m.file,
          line: m.line,
          before: m.before,
          after: m.after,
          outcome: j.verdict === 'error' ? 'stillborn' : j.verdict === 'fail' ? 'caught' : 'missed',
          firedBy: j.firedBy,
          failing: j.failing,
          firstFailing: j.firstFailing,
          ...(observable === undefined ? {} : { observable }),
          ...(j.note ? { note: j.note } : {}),
          seconds: j.seconds,
        };
        fs.writeFileSync(file, JSON.stringify(r));
        done.set(m.id, r);
        info(
          `${r.outcome === 'caught' ? c.green('caught ') : r.outcome === 'missed' ? c.red('MISSED ') : c.dim('stillborn')} ${r.id.padEnd(28)} ${r.file}:${r.line}`,
        );
      });
    }
    for (const m of plan) {
      const r = done.get(m.id) as MutantResult;
      applyNotes(r, o.pack, o.notes, r.observable);
      results.push(r);
    }
    const digestAfter = digestTree(portDir);
    if (digestAfter !== digestBefore)
      throw new Error('the port folder changed during the run: mutants must only touch temp copies');
    return buildReport({
      shard: o.shard,
      pack: o.pack,
      family,
      proof,
      portDir: path.relative(o.root, portDir),
      portDigest: digestBefore,
      proofArgs: o.proofArgs ?? [],
      base,
      results,
    });
  } finally {
    runner.teardown();
    if (!o.keep && !o.work) fs.rmSync(work, { recursive: true, force: true });
  }
}

export function buildReport(x: {
  shard?: string;
  pack: string;
  family: Family;
  proof: string;
  portDir: string;
  portDigest: string;
  proofArgs: string[];
  base: Judged;
  results: MutantResult[];
}): MutateReport {
  const judged = x.results.filter((r) => r.outcome !== 'stillborn');
  const caught = judged.filter((r) => r.outcome === 'caught').length;
  const missed = judged.length - caught;
  return {
    schema: REPORT_SCHEMA,
    pack: x.pack,
    mode: x.family,
    proof: x.proof,
    proofArgs: x.proofArgs,
    ...(x.shard ? { shard: x.shard } : {}),
    portDir: x.portDir,
    portDigest: x.portDigest,
    baseline: { verdict: x.base.verdict, summary: x.base.summary, seconds: x.base.seconds },
    summary: {
      planned: x.results.length,
      stillborn: x.results.length - judged.length,
      judged: judged.length,
      caught,
      missed,
      catchRate: judged.length ? Math.round((1000 * caught) / judged.length) / 10 : 0,
      ...(x.family === 'web'
        ? { missedUnobserved: judged.filter((r) => r.outcome === 'missed' && r.observable === false).length }
        : {}),
    },
    operators: operatorsOf(x.family)
      .map((op) => {
        const rs = judged.filter((r) => r.operator === op.id);
        return {
          id: op.id,
          judged: rs.length,
          caught: rs.filter((r) => r.outcome === 'caught').length,
          missed: rs.filter((r) => r.outcome === 'missed').length,
        };
      })
      .filter((o) => o.judged > 0),
    mutants: x.results,
    environment: {
      node: process.version,
      platform: `${os.platform()} ${os.arch()}`,
      ...(process.env.GITHUB_RUN_ID
        ? {
            run: `${process.env.GITHUB_SERVER_URL ?? 'https://github.com'}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`,
            runner: `${process.env.ImageOS ?? ''} ${process.env.ImageVersion ?? ''}`.trim(),
          }
        : {}),
    },
  };
}

/** What differs between a fresh result and the committed one, ignoring timings and environment. */
export function compareReports(
  fresh: (Pick<MutantResult, 'id' | 'file' | 'line' | 'before' | 'after'> & {
    outcome?: MutantResult['outcome'];
  })[],
  committed: MutateReport,
): string[] {
  const problems: string[] = [];
  for (const f of fresh) {
    const old = committed.mutants.find((m) => m.id === f.id);
    if (!old) problems.push(`${f.id}: not in the committed report`);
    else if (old.file !== f.file || old.line !== f.line || old.before !== f.before || old.after !== f.after)
      problems.push(
        `${f.id}: the planted change differs from the committed one (the port source or a rule changed): ${old.file}:${old.line} vs ${f.file}:${f.line}`,
      );
    else if (f.outcome && old.outcome !== f.outcome)
      problems.push(`${f.id}: ${f.outcome} now, ${old.outcome} in the committed report`);
  }
  return problems;
}

/** The committed report must account for every miss: a missed mutant without a stated reason is a failed check. */
export function reportProblems(r: MutateReport): string[] {
  const problems: string[] = [];
  for (const m of r.mutants)
    if (m.outcome === 'missed' && !m.why)
      problems.push(`${r.pack}/${m.id}: missed, with no reason in source-mutants-notes.json`);
  if (r.baseline.verdict !== 'pass') problems.push(`${r.pack}: the baseline did not pass`);
  return problems;
}

/**
 * Joins shard reports of one pack into one: same port, same proof arguments, every baseline passed, no mutant twice. The
 * mutants come back in plan order.
 */
export function mergeShards(shards: MutateReport[], planOrder: string[]): MutateReport {
  if (!shards.length) throw new Error('nothing to merge');
  const first = shards[0];
  for (const s of shards) {
    if (s.pack !== first.pack) throw new Error(`shards of different packs: ${first.pack} and ${s.pack}`);
    if (s.portDigest !== first.portDigest) throw new Error('shards were made from different port sources');
    if (s.proofArgs.join(' ') !== first.proofArgs.join(' '))
      throw new Error('shards were made with different proof arguments');
    if (s.baseline.verdict !== 'pass')
      throw new Error(`the baseline of shard ${s.shard ?? '?'} did not pass`);
  }
  const byId = new Map<string, MutantResult>();
  for (const s of shards)
    for (const m of s.mutants) {
      if (byId.has(m.id)) throw new Error(`mutant ${m.id} is in two shards`);
      byId.set(m.id, m);
    }
  const results = planOrder.filter((id) => byId.has(id)).map((id) => byId.get(id) as MutantResult);
  if (results.length !== byId.size)
    throw new Error('a shard holds a mutant that is not in the plan (the source or a rule changed)');
  const base = { ...first.baseline, seconds: Math.max(...shards.map((s) => s.baseline.seconds)) };
  return buildReport({
    pack: first.pack,
    family: first.mode,
    proof: first.proof,
    portDir: first.portDir,
    portDigest: first.portDigest,
    proofArgs: first.proofArgs,
    base: { ...base, firedBy: [], failing: 0, firstFailing: [] },
    results,
  });
}
