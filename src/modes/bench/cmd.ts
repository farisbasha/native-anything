import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { c, info } from '../../core/util/log.js';
import { writeLeaderboard } from './leaderboard.js';
import { commitmentOf } from './prng.js';
import { prepareInputs, runBench } from './run.js';
import { benchDir, listTasks, loadTask } from './task.js';
import type { TaskCard, TrustLevel } from './types.js';

export interface BenchArgs {
  bench?: string;
  task?: string;
  submission?: string;
  seed?: string;
  'seed-file'?: string;
  round?: string;
  trust?: string;
  out?: string;
  result?: string;
  cache?: string;
  results?: string;
  'keep-report'?: boolean;
  /** `bench kit --harness`: add the rewrite-anything harness (kernel agent files and a started migration). */
  harness?: boolean;
  'skip-hidden'?: boolean;
  'ref-port'?: string;
  'sub-port'?: string;
  json?: boolean;
}

export const BENCH_HELP = `  rwa bench list                          task cards (source pinned, target stack, budget)
  rwa bench show <task>                   the card, human readable
  rwa bench kit <task> --out <dir> [--harness]
                                          agent workspace: brief, pinned inputs, reference rig, visible config (no holdout code);
                                          --harness adds the rewrite-anything harness (kernel agent files, a started migration)
  rwa bench run <task> --submission <dir> --seed <s> | --seed-file <f>   [--round <name>] [--trust scripted|self-reported|maintainer-run]
                [--out <dir>] [--result <file.json>] [--keep-report]     build reference + submission in Docker, score both suites
  rwa bench commit [--seed <s> | --seed-file <f>]   print the sha256 commitment of a seed (publish it before a round)
  rwa bench leaderboard [--results <dir>] [--out <dir>] [--bench <dir>]   results -> leaderboard.json + static page`;

function seedOf(a: BenchArgs): { seed: string; secret: boolean } {
  if (a['seed-file'])
    return { seed: fs.readFileSync(path.resolve(a['seed-file']), 'utf8').trim(), secret: true };
  if (a.seed !== undefined) return { seed: a.seed, secret: false };
  if (process.env.RWA_BENCH_SEED) return { seed: process.env.RWA_BENCH_SEED, secret: true };
  throw new Error(
    'a seed is needed: --seed <text> (public smoke round), --seed-file <file> or RWA_BENCH_SEED (secret round)',
  );
}

function brief(card: TaskCard): string {
  return `# ${card.title}

${card.summary}

## What to build
- Port **${card.source.name}** (${card.source.stack}, ${card.source.license}) to **${card.target.stack}** (${card.target.language}).
- Source, pinned: ${card.source.repo} at \`${card.source.commit}\` (cloned in \`inputs/\`).
${card.target.requirements.map((r) => `- ${r}`).join('\n')}

## Submission contract
- Put the port in a folder with a \`${card.contract.dockerfile}\` that starts the service listening on port ${card.contract.port}.
- Readiness: \`GET ${card.contract.ready}\` must answer. ${card.contract.state}
- Add \`bench-submission.json\`: \`{"task": "${card.id}", "agent": {"kind": "agent", "name": "...", "model": "...", "version": "...", "harness": "..."}, "usage": {"tokensInput": 0, "tokensOutput": 0, "wallClockSeconds": 0}}\`. Report what your harness really measured; leave out what it did not.

## Budget
${card.budget.wallClockMinutes} minutes wall clock and ${card.budget.tokens.toLocaleString('en')} tokens. ${card.budget.note}

## How it is scored
A script replays requests against the reference service and your port and diffs status, headers and normalised bodies. Two suites: the **visible** one (the public corpus in \`inputs/\` plus generated edge probes, you can run it yourself, see \`rewrite-anything.api.json\`) and a **hidden** one (${card.hidden.scenarios} generated scenarios: users, articles, comments, permissions, paging, odd input, from a seed you do not have). A request keeps its credit only if nothing differs: a wrong status code costs the whole request (${card.scoring.fatalCategories.join(', ')}), other differences cost by severity (high ${card.scoring.severity.high}, medium ${card.scoring.severity.medium}, low ${card.scoring.severity.low} of the request's credit). Score = ${card.scoring.weights.visible * 100}% visible + ${card.scoring.weights.hidden * 100}% hidden. Port the service, not the visible corpus: the reference is the truth.

## Run the visible suite yourself
\`\`\`
docker build -t rwab-ref rig/ && npx rewrite-anything prove api --config rewrite-anything.api.json
\`\`\`
`;
}

/** The harness string a kit with --harness asks the submitter to report (bench-submission.json agent.harness). */
export const harnessLabel = (toolVersion: string) =>
  `rewrite-anything harness ${toolVersion} (kernel + rwa next)`;

/**
 * `bench kit --harness`: the same kit plus what `rwa init` and `rwa start` give a user: the kernel in the agent files
 * (AGENTS.md, CLAUDE.md, Cursor, Copilot) and a started migration (approvals auto: no person in a bench run), so the
 * agent can follow `rwa next` with the reference as the original. Without the flag the kit is unchanged: the same
 * agent with and without it is the measure of what the harness adds (HARNESS-DESIGN 5.5).
 */
function addHarness(out: string, toolVersion: string): void {
  const cli = path.join(import.meta.dirname, '..', '..', 'cli.js');
  for (const args of [
    ['init', '--agent', 'all', '--dir', out],
    ['start', '--approvals', 'auto', '--dir', out],
  ]) {
    const r = spawnSync(process.execPath, [cli, ...args], { cwd: out, encoding: 'utf8' });
    if (r.status !== 0)
      throw new Error(`bench kit --harness: rwa ${args.join(' ')} failed:\n${r.stdout}${r.stderr}`);
  }
  fs.appendFileSync(
    path.join(out, 'TASK.md'),
    `\n## Harness\nThis kit includes the rewrite-anything harness: the agent files hold its kernel and a migration is started here (the original is the source in \`inputs/\`, the port goes in \`port/\`). Run \`rwa next\` and follow it. Report \`"harness": "${harnessLabel(toolVersion)}"\` in bench-submission.json, next to the agent you ran.\n`,
  );
}

export async function benchCommand(rest: string[], a: BenchArgs, toolVersion: string): Promise<number> {
  const sub = rest[0];
  const bench = (() => {
    try {
      return benchDir(a.bench);
    } catch (e) {
      if (sub === 'commit') return '';
      throw e;
    }
  })();
  switch (sub) {
    case 'list': {
      const ids = listTasks(bench);
      if (a.json)
        console.log(
          JSON.stringify(
            ids.map((i) => loadTask(bench, i).card),
            null,
            2,
          ),
        );
      else
        for (const id of ids) {
          const t = loadTask(bench, id).card;
          console.log(
            `${id.padEnd(34)} ${t.source.name} (${t.source.stack}) -> ${t.target.stack}; budget ${t.budget.wallClockMinutes} min, ${t.budget.tokens} tokens`,
          );
        }
      return 0;
    }
    case 'show': {
      const t = loadTask(bench, rest[1] ?? a.task ?? '');
      console.log(a.json ? JSON.stringify(t.card, null, 2) : brief(t.card));
      return 0;
    }
    case 'prepare': {
      const t = loadTask(bench, rest[1] ?? a.task ?? '');
      prepareInputs(t, path.resolve(a.cache ?? path.join(os.homedir(), '.cache', 'rwa-bench')));
      return 0;
    }
    case 'kit': {
      const t = loadTask(bench, rest[1] ?? a.task ?? '');
      if (!a.out) throw new Error('usage: rwa bench kit <task> --out <dir>');
      const out = path.resolve(a.out);
      fs.mkdirSync(out, { recursive: true });
      const inputs = path.join(out, 'inputs');
      prepareInputs(t, inputs);
      fs.cpSync(path.join(bench, t.card.reference.rig), path.join(out, 'rig'), { recursive: true });
      fs.writeFileSync(path.join(out, 'task.json'), `${JSON.stringify(t.card, null, 2)}\n`);
      fs.writeFileSync(path.join(out, 'TASK.md'), brief(t.card));
      fs.mkdirSync(path.join(out, 'port'), { recursive: true });
      const cfg = {
        title: `${t.card.title}: your port vs the reference`,
        outDir: 'proof-out',
        old: {
          name: 'reference',
          baseUrl: 'http://127.0.0.1:18701',
          reset: `docker rm -f rwab-ref >/dev/null 2>&1; docker run -d --name rwab-ref -p 127.0.0.1:18701:${t.card.reference.port} rwab-ref >/dev/null`,
          ready: { path: t.card.reference.ready, timeoutMs: 60000 },
        },
        new: {
          name: 'port',
          baseUrl: 'http://127.0.0.1:18702',
          reset: `docker rm -f rwab-port >/dev/null 2>&1; docker build -q -t rwab-port port/ >/dev/null && docker run -d --name rwab-port -p 127.0.0.1:18702:${t.card.contract.port} -e PORT=${t.card.contract.port} rwab-port >/dev/null`,
          ready: { path: t.card.contract.ready, timeoutMs: 60000 },
        },
        corpus: t.card.visible.corpus.map((x) => ({ kind: x.kind, path: path.posix.join('inputs', x.path) })),
        probes: { maxPerRequest: t.card.visible.probesPerRequest },
        matrix: { enabled: false },
        noiseRuns: 1,
        determinism: { runId: 'r1' },
      };
      fs.writeFileSync(path.join(out, 'rewrite-anything.api.json'), `${JSON.stringify(cfg, null, 2)}\n`);
      if (a.harness) addHarness(out, toolVersion);
      info(
        `${c.green('kit ready')} ${out} (brief: TASK.md; put the port in port/${a.harness ? '; harness: run rwa next' : ''})`,
      );
      return 0;
    }
    case 'run': {
      const taskId = rest[1] ?? a.task;
      if (!taskId || !a.submission)
        throw new Error('usage: rwa bench run <task> --submission <dir> --seed <s> [--out <dir>]');
      const { seed, secret } = seedOf(a);
      const trust = (a.trust ?? 'self-reported') as TrustLevel;
      if (!['scripted', 'self-reported', 'maintainer-run'].includes(trust))
        throw new Error('--trust must be scripted, self-reported or maintainer-run');
      const out = path.resolve(a.out ?? path.join('bench-out', taskId));
      const res = await runBench({
        bench,
        task: taskId,
        submission: path.resolve(a.submission),
        seed,
        round: a.round ?? (secret ? 'unnamed-secret-round' : 'smoke'),
        seedPublic: !secret,
        trust,
        out,
        cache: a.cache,
        toolVersion,
        refPort: a['ref-port'] ? Number(a['ref-port']) : undefined,
        subPort: a['sub-port'] ? Number(a['sub-port']) : undefined,
        keepReport: a['keep-report'],
        skipHidden: a['skip-hidden'],
      });
      const file = path.resolve(a.result ?? path.join(out, 'result.json'));
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, `${JSON.stringify(res, null, 2)}\n`);
      if (a.json) console.log(JSON.stringify(res, null, 2));
      else if (res.status === 'did-not-run') info(c.red(`did not run: ${res.error}`));
      else {
        const s = res.suites;
        info(
          `${c.bold(`score ${res.score.total}`)} (visible ${res.score.visible}: ${s?.visible.passing}/${s?.visible.requests} requests clean; hidden ${res.score.hidden}: ${s?.hidden.passing}/${s?.hidden.requests}; gap ${res.score.gap})`,
        );
      }
      info(c.dim(`wrote ${file}`));
      return res.status === 'scored' ? 0 : 1;
    }
    case 'commit': {
      const { seed } = seedOf(a);
      console.log(commitmentOf(seed));
      return 0;
    }
    case 'leaderboard': {
      const results = path.resolve(a.results ?? path.join(bench, 'results'));
      const out = path.resolve(a.out ?? path.join(bench, 'site'));
      const files = writeLeaderboard(bench, results, out, toolVersion);
      for (const f of files) info(`wrote ${f}`);
      return 0;
    }
    default:
      console.log(BENCH_HELP);
      return sub ? 1 : 0;
  }
}
