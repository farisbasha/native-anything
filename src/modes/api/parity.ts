import fs from 'node:fs';
import path from 'node:path';
import { closePooledSessions } from '../../core/adapters/command.js';
import { validateParityReport } from '../../core/schema/validate.js';
import { info } from '../../core/util/log.js';
import { cookieShape } from './compare/cookies.js';
import { compareEffects, type EffectsComparison } from './compare/effects.js';
import { compareResponses } from './compare/responses.js';
import { type LoadedCorpus, loadCorpus } from './corpus/load.js';
import { compareDb, type DbComparison } from './db/diff.js';
import { dbHook, snapshotOf } from './db/hook.js';
import { applyWaivers, counts, type Finding, SEVERITY_RANK, type Severity } from './findings.js';
import { renderHtml } from './html.js';
import { compareMatrix, type MatrixComparison, matrixHooks, matrixOf } from './matrix/matrix.js';
import { applyCommandNormalisers } from './normalisers/command.js';
import { type RunHooks, replayAll } from './replay/run.js';
import { buildReports } from './report.js';
import { SinkHub } from './sinks/hub.js';
import type { ApiConfig, RunResult } from './types.js';

export type FailOn = Severity | 'none';

export interface ParityOptions {
  toolVersion: string;
  /** Lowest severity that makes the exit code non-zero. Default `low` (any counted finding). */
  failOn?: FailOn;
  /** Write files to cfg.outDir. */
  write?: boolean;
  /** Overrides the report's `direction` (upgrade check names the framework and both versions). */
  direction?: { from: { framework: string; version?: string }; to: { framework: string; version?: string } };
}

export interface ParityOutcome {
  report: Record<string, unknown>;
  agent: Record<string, unknown>;
  findings: Finding[];
  runs: RunResult[];
  /** 0 = parity, 2 = counted findings at or above --fail-on. (1 is reserved for tool errors.) */
  exitCode: number;
  files: string[];
  html: string;
}

/** Runs hooks one after another, in the order given. */
export function mergeHooks(...hs: RunHooks[]): RunHooks {
  const seq =
    <A extends unknown[]>(fns: (((...a: A) => Promise<void>) | undefined)[]) =>
    async (...a: A) => {
      for (const f of fns) await f?.(...a);
    };
  return {
    afterReset: seq(hs.map((h) => h.afterReset)),
    beforeStep: seq(hs.map((h) => h.beforeStep)),
    afterStep: seq(hs.map((h) => h.afterStep)),
    afterRun: seq(hs.map((h) => h.afterRun)),
    finish: seq(hs.map((h) => h.finish)),
    lifecycleEnv: () => Object.assign({}, ...hs.map((h) => h.lifecycleEnv?.() ?? {})),
  };
}

export function exitCodeFor(findings: Finding[], failOn: FailOn): number {
  if (failOn === 'none') return 0;
  return findings.some((f) => counts(f) && SEVERITY_RANK[f.severity] <= SEVERITY_RANK[failOn]) ? 2 : 0;
}

const clip = (s: string, n = 4000) => (s.length > n ? `${s.slice(0, n)}...` : s);
const redact = (s: string) =>
  s
    .replace(/("(?:[^"\\]*(?:pass(?:word)?|secret|token)[^"\\]*)"\s*:\s*)"[^"]*"/gi, '$1"<redacted>"')
    .replace(/((?:^|&)[^=&]*(?:pass(?:word)?|secret|token)[^=&]*=)[^&]*/gi, '$1<redacted>');

/** Raw exchanges as JSON lines, credentials removed. */
function exchangeLines(r: RunResult): string {
  return `${r.exchanges
    .map((e) =>
      JSON.stringify({
        id: e.id,
        method: e.method,
        path: e.path,
        status: e.status,
        reqHeaders: Object.fromEntries(
          Object.entries(e.reqHeaders).map(([k, v]) => [
            k,
            /^(authorization|cookie|set-cookie|x-api-key)$/i.test(k) ? '<redacted>' : v,
          ]),
        ),
        reqBody: e.reqBody ? redact(clip(e.reqBody, 1000)) : undefined,
        // every response header, as evidence for header findings; cookie values never leave the run
        headers: Object.fromEntries(
          Object.entries(e.headers).map(([k, v]) => [
            k,
            k === 'set-cookie'
              ? (e.setCookies ?? [])
                  .map((c) => cookieShape(c))
                  .filter((c) => !!c)
                  .map((c) => `${c.name}=<redacted>${c.attrs ? `; ${c.attrs}` : ''}`)
                  .join(', ')
              : v,
          ]),
        ),
        body: redact(clip(e.bodyText)),
        ms: e.ms,
        ...(e.error ? { error: e.error } : {}),
        ...(e.unresolved.length ? { unresolved: e.unresolved } : {}),
        ...(e.effects ? { effects: e.effects } : {}),
      }),
    )
    .join('\n')}\n`;
}

/** Everything `rwa prove api` does: corpus, three-plus runs, comparators, report files, exit code. */
export async function runApiParity(
  cfg: ApiConfig,
  opts: ParityOptions,
  corpusIn?: LoadedCorpus,
): Promise<ParityOutcome> {
  const corpus = corpusIn ?? loadCorpus(cfg);
  for (const w of corpus.warnings) info(`warning: ${w}`);
  if (corpus.main.length === 0) throw new Error('the corpus is empty: no requests were imported');
  const hub = new SinkHub(cfg);
  await hub.start();
  let runs: RunResult[];
  try {
    const hooks = mergeHooks(
      cfg.matrix.enabled ? matrixHooks(cfg) : {},
      cfg.sinks ? hub.hooks() : {},
      dbHook(cfg),
      { lifecycleEnv: () => hub.env() },
    );
    runs = await replayAll(cfg, corpus.main, corpus.probes, corpus.vars, hooks);
  } finally {
    await hub.stop();
    await closePooledSessions();
  }
  // Normalisers in other languages rewrite bodies on COPIES: the exchanges written to disk keep the raw ones.
  const { runs: compared, applied: normalisers } = await applyCommandNormalisers(cfg, runs);
  const oldRun = compared.find((r) => r.label === 'old') as RunResult;
  const newRun = compared.find((r) => r.label === 'new') as RunResult;
  const noiseRuns = compared.filter((r) => r.label.startsWith('old-noise-'));
  const response = compareResponses(cfg, corpus.requests, oldRun, newRun, noiseRuns);
  const findings: Finding[] = [...response.findings];
  const warnings: string[] = [];
  let effects: EffectsComparison | undefined;
  if (cfg.sinks) {
    effects = compareEffects(cfg, corpus.requests, oldRun, newRun, noiseRuns);
    findings.push(...effects.findings);
  }
  let db: DbComparison | undefined;
  if (cfg.db) {
    const so = snapshotOf(oldRun);
    const sn = snapshotOf(newRun);
    if (so && sn) {
      db = compareDb(
        cfg,
        cfg.db,
        so,
        sn,
        noiseRuns.map(snapshotOf).filter((s) => !!s),
      );
      findings.push(...db.findings);
      warnings.push(...so.errors, ...sn.errors);
    }
  }
  let matrix: MatrixComparison | undefined;
  if (cfg.matrix.enabled) {
    const mo = matrixOf(oldRun);
    const mn = matrixOf(newRun);
    matrix = compareMatrix(cfg, mo, mn, noiseRuns.map(matrixOf));
    findings.push(...matrix.findings);
    for (const m of [mo, mn])
      if (m?.setupFailed.length)
        warnings.push(
          `role setup failed for: ${m.setupFailed.join(', ')} (that role is missing from the matrix)`,
        );
  }
  const { unused } = applyWaivers(findings, cfg.waivers);
  const { report, agent } = buildReports(
    {
      cfg,
      corpus,
      runs,
      response,
      effects,
      db,
      matrix,
      findings,
      unusedWaivers: unused,
      warnings,
      normalisers,
    },
    opts.toolVersion,
    new Date(),
    opts.direction,
  );
  const errs = validateParityReport(report);
  if (errs.length)
    throw new Error(`internal error: the API report is not valid v0:\n  - ${errs.join('\n  - ')}`);
  const html = renderHtml(report, agent, findings);
  const files: string[] = [];
  if (opts.write !== false) {
    fs.mkdirSync(path.join(cfg.outDir, 'exchanges'), { recursive: true });
    const put = (name: string, text: string) => {
      const f = path.join(cfg.outDir, name);
      fs.writeFileSync(f, text);
      files.push(f);
    };
    put('proof-report.v0.json', `${JSON.stringify(report, null, 2)}\n`);
    put('findings.json', `${JSON.stringify(agent, null, 2)}\n`);
    put('report.html', html);
    for (const r of runs) put(path.join('exchanges', `${r.label}.jsonl`), exchangeLines(r));
  }
  return {
    report,
    agent,
    findings,
    runs,
    exitCode: exitCodeFor(findings, opts.failOn ?? 'low'),
    files,
    html,
  };
}
