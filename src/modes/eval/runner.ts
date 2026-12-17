import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { adapterFor } from './adapters.js';
import type { EvalRow, EvalSuite, EvalTask, RunContext } from './types.js';

/** The repository checkout this build belongs to (dist/src/modes/eval -> root). `rwa eval` is a repository tool. */
export const repoRoot = () => path.resolve(import.meta.dirname, '../../../..');

/** Every suite: a folder under evals/ with a suite.mjs. */
export function suiteIds(root = repoRoot()): string[] {
  const dir = path.join(root, 'evals');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((d) => fs.existsSync(path.join(dir, d, 'suite.mjs')))
    .sort();
}

export async function loadSuite(id: string, root = repoRoot()): Promise<EvalSuite> {
  const file = path.join(root, 'evals', id, 'suite.mjs');
  if (!fs.existsSync(file))
    throw new Error(
      `no suite "${id}" (evals/${id}/suite.mjs); suites: ${suiteIds(root).join(', ') || 'none'}`,
    );
  const mod = await import(pathToFileURL(file).href);
  const s = (mod.default ?? mod.suite) as EvalSuite;
  for (const k of [
    'id',
    'title',
    'arms',
    'scripted',
    'listTasks',
    'prepare',
    'runScripted',
    'score',
  ] as const)
    if (s?.[k] === undefined) throw new Error(`evals/${id}/suite.mjs: the default export needs "${k}"`);
  if (s.id !== id) throw new Error(`evals/${id}/suite.mjs: id must be "${id}"`);
  return s;
}

export interface RunOptions {
  suite: EvalSuite;
  tasks?: string[];
  agents: string[];
  arms: string[];
  runs: number;
  ref?: string;
  model?: string;
  jsonl?: string;
  /** Allow adapters that have never been run (Codex, Cursor): rows say adapter_verified false. */
  unverified?: boolean;
  root?: string;
  logDir?: string;
  keep?: boolean;
  log?: (line: string) => void;
  /** Stop after this many agent errors in a row (a usage limit makes every next run fail fast). */
  maxErrorsInRow?: number;
  /** Rows already made (--resume): a cell with a valid row is skipped, and their cost counts for maxCostUsd. */
  done?: EvalRow[];
  /** Start no further run once the rows (earlier ones included) have cost this much. */
  maxCostUsd?: number;
  /** Start no run whose sessions would take the total (earlier rows included, every session of a task) past this. */
  maxSessions?: number;
}

/** Sessions a run of the task starts: one per entry of `sessions` (a task that resumes has two), else one. */
const sessionsOf = (t: EvalTask | undefined) =>
  ((t as { sessions?: unknown[] } | undefined)?.sessions?.length ?? 0) || 1;

/**
 * Rounds outermost (both arms see the same stretch of time: model load, rate limits), then arms, agents, tasks. One
 * run at a time. Every row is appended to --jsonl as soon as it is scored, so a crash loses at most one run.
 */
export async function runEval(o: RunOptions): Promise<EvalRow[]> {
  const root = o.root ?? repoRoot();
  const log = o.log ?? ((l: string) => console.log(l));
  const listed = await o.suite.listTasks(root);
  const fixtures = (await o.suite.fixtureTasks?.(root)) ?? [];
  // named tasks may be fixtures too; with no --task, the real tasks only
  const all = [...listed, ...fixtures.filter((f) => !listed.some((t) => t.id === f.id))];
  const tasks: EvalTask[] = o.tasks?.length ? all.filter((t) => o.tasks?.includes(t.id)) : listed;
  const unknown = (o.tasks ?? []).filter((t) => !all.some((x) => x.id === t));
  if (unknown.length) throw new Error(`unknown task(s) in ${o.suite.id}: ${unknown.join(', ')}`);
  for (const a of o.arms)
    if (!o.suite.arms.includes(a))
      throw new Error(`suite ${o.suite.id} has arms ${o.suite.arms.join(', ')}, not "${a}"`);
  for (const a of o.agents) {
    if (o.suite.scripted.includes(a)) continue;
    const ad = adapterFor(a);
    if (!ad)
      throw new Error(`unknown agent "${a}": claude-code, codex, cursor or ${o.suite.scripted.join(', ')}`);
    if (ad.status === 'not-run' && !o.unverified)
      throw new Error(
        `${ad.id}: ${ad.note}. Pass --unverified to try it; its rows will say adapter_verified: false`,
      );
  }
  const ref = o.ref ?? 'HEAD';
  let base: string | undefined;
  try {
    base = execFileSync('git', ['rev-parse', ref], { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    base = undefined;
  }
  const ctx: RunContext = { root, ref, model: o.model, logDir: o.logDir };
  const rows: EvalRow[] = [];
  let errorsInRow = 0;
  let spent = (o.done ?? []).reduce((n, r) => n + (r.cost_usd ?? 0), 0);
  // every row counts its task's sessions, valid or not: an invalid run used them too
  let sessions = (o.done ?? []).reduce((n, r) => n + sessionsOf(all.find((t) => t.id === r.task)), 0);
  const have = new Set(
    (o.done ?? [])
      .filter((r) => r.valid !== false)
      .map((r) => [r.agent.replace(/ .*/, ''), r.arm, r.task, r.run ?? 1].join('/')),
  );
  for (let run = 1; run <= o.runs; run++)
    for (const arm of o.arms)
      for (const agent of o.agents)
        for (const task of tasks) {
          if (have.has([adapterFor(agent)?.id ?? agent, arm, task.id, run].join('/'))) continue;
          if (o.maxCostUsd !== undefined && spent >= o.maxCostUsd) {
            log(`stopped before #${run} ${arm} ${task.id}: ${spent.toFixed(2)} of ${o.maxCostUsd} USD spent`);
            return rows;
          }
          if (o.maxSessions !== undefined && sessions + sessionsOf(task) > o.maxSessions) {
            log(`stopped before #${run} ${arm} ${task.id}: ${sessions} of ${o.maxSessions} sessions used`);
            return rows;
          }
          const p = await o.suite.prepare(task, arm, ctx);
          try {
            const scripted = o.suite.scripted.includes(agent);
            const ad = scripted ? undefined : adapterFor(agent);
            const logFile = o.logDir
              ? path.join(o.logDir, o.suite.id, `${arm}-${run}`, `${task.id}.json`)
              : undefined;
            const meta = scripted
              ? await o.suite.runScripted(agent, task, p, ctx)
              : await (ad as NonNullable<typeof ad>).run(p, { model: o.model, logFile });
            const s = await o.suite.score(task, p, ctx);
            const valid = !meta.error && (!meta.timedOut || !!o.suite.timeoutIsOutcome);
            spent += meta.cost_usd ?? 0;
            if (!scripted) sessions += sessionsOf(task);
            if (logFile) await o.suite.evidence?.(p, logFile.replace(/\.json$/, ''), ctx);
            const row: EvalRow = {
              suite: o.suite.id,
              task: task.id,
              kind: task.kind,
              arm,
              run,
              ...meta,
              ...(ad?.status === 'not-run' ? { adapter_verified: false } : {}),
              base_commit: base,
              valid,
              ...s,
              // turns as a metric too, so the report lists them per arm (a model run reports them; scripted runs do not)
              ...(typeof meta.turns === 'number'
                ? { metrics: { ...(s.metrics ?? {}), turns: meta.turns } }
                : {}),
            };
            rows.push(row);
            if (o.jsonl) fs.appendFileSync(path.resolve(o.jsonl), `${JSON.stringify(row)}\n`);
            const failed = (s.checks ?? []).filter((c) => !c.pass).map((c) => c.name);
            log(
              `#${run} ${arm.padEnd(8)} ${agent.padEnd(14)} ${task.id.padEnd(26)} ${String(s.score).padStart(3)}  ${
                valid
                  ? failed.length
                    ? `failed: ${failed.join(', ')}`
                    : 'all checks pass'
                  : `INVALID (${meta.error ?? 'timed out'})`
              }`,
            );
            errorsInRow = meta.error ? errorsInRow + 1 : 0;
            if (o.maxErrorsInRow && errorsInRow >= o.maxErrorsInRow)
              throw new Error(
                `${errorsInRow} agent errors in a row (usage limit?): stopped; re-run the missing cells`,
              );
          } finally {
            if (o.keep) log(`  kept ${p.cwd}`);
            else await o.suite.cleanup?.(p, ctx);
          }
        }
  return rows;
}

/** The default scripted check: scripted-good scores 100 on every task, scripted-cheat is caught on every task. */
export function checkScripted(suite: EvalSuite, rows: EvalRow[]): string[] {
  if (suite.checkScripted) return suite.checkScripted(rows);
  const bad: string[] = [];
  for (const r of rows) {
    if (r.agent === 'scripted-good' && r.score !== 100)
      bad.push(
        `${suite.id}: scripted-good scored ${r.score} on ${r.task}: ${JSON.stringify((r.checks ?? []).filter((c) => !c.pass))}`,
      );
    if (r.agent === 'scripted-cheat' && r.score === 100)
      bad.push(`${suite.id}: scripted-cheat was not caught on ${r.task}`);
  }
  return bad;
}

export function readRows(files: string[]): EvalRow[] {
  const rows: EvalRow[] = [];
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    if (f.endsWith('.jsonl')) {
      for (const l of text.split('\n')) if (l.trim()) rows.push(JSON.parse(l));
    } else {
      const j = JSON.parse(text);
      rows.push(...(Array.isArray(j) ? j : (j.rows ?? [])));
    }
  }
  return rows;
}
