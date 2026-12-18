import fs from 'node:fs';
import path from 'node:path';
import { conformanceRun } from '../../../commands/conformance.js';
import { c, info } from '../../../core/util/log.js';
import { loadFixture } from './fixture.js';
import { applyBlocks, renderMarkdown, renderSvg, runSelftest, type SelftestResult } from './selftest.js';

export interface SelftestOptions {
  /** Folder of recorded captures (see fixture.ts). */
  fixture: string;
  toolVersion: string;
  json?: boolean;
  md?: boolean;
  svg?: string;
  out?: string;
  /** Fail (exit 2) when the catch rate falls below this %, or any false alarm / reproduction mismatch occurs. */
  minCatch?: number;
  /** Fail when the committed result file differs from a fresh run. */
  check?: string;
  /** Comma-separated Markdown files with generated `<!-- trust:...:start/end -->` blocks: rewritten with --out, checked otherwise. */
  docs?: string;
}

export function formatSummary(r: SelftestResult): string {
  const s = r.summary;
  const rows = r.mutations.map(
    (m) =>
      `  ${m.sensitivity ? c.dim('probe   ') : m.verdict === 'caught' || m.verdict === 'ok' ? c.green(m.verdict.padEnd(8)) : m.verdict === 'not-applicable' ? c.dim(m.verdict.padEnd(8)) : c.red(m.verdict.padEnd(8))} ${m.id.padEnd(26)} ${m.benign ? `false alarms ${m.falseAlarms}/${m.trials.length}` : `caught ${m.caught}/${m.trials.length}`}`,
  );
  return [
    ...rows,
    '',
    `planted defects caught: ${s.planted.caught}/${s.planted.trials} (${s.planted.catchRate}%), ${s.fullyCaught} of ${s.planted.mutations} types in every screen`,
    `false alarms: ${s.benign.falseAlarms}/${s.benign.trials} benign probes, ${s.clean.falseAlarms}/${s.clean.pairs} clean pairs`,
    `real earlier defects flagged: ${s.real.caught}/${s.real.defects}`,
    `noise floor: ${r.noiseFloor.status}`,
  ].join('\n');
}

/** What makes a selftest run a failure: regressions in the recorded pairs, the catch-rate floor, a stale committed result. */
export function selftestProblems(
  result: SelftestResult,
  o: Pick<SelftestOptions, 'minCatch' | 'check' | 'fixture'>,
  text: string,
): string[] {
  const problems: string[] = [];
  for (const rp of result.reproduction)
    if (!rp.ok)
      problems.push(
        `recorded pair ${rp.screen}: recorded ${rp.recorded}, re-judged ${rp.now} or numbers differ`,
      );
  if (result.summary.clean.falseAlarms > 0) problems.push('a clean recorded pair no longer passes');
  if (result.summary.real.caught < result.summary.real.defects)
    problems.push('a recorded real defect now passes');
  if (o.minCatch !== undefined && result.summary.planted.catchRate < o.minCatch)
    problems.push(`catch rate ${result.summary.planted.catchRate}% is below the floor of ${o.minCatch}%`);
  if (o.check) {
    const f = path.resolve(o.check);
    if (!fs.existsSync(f)) problems.push(`${o.check} does not exist (run rwa selftest --out)`);
    else if (withoutToolVersion(fs.readFileSync(f, 'utf8')) !== withoutToolVersion(text))
      problems.push(
        `${o.check} is stale: re-run \`rwa selftest --fixture ${o.fixture} --out ${path.dirname(o.check)}\` and commit`,
      );
  }
  return problems;
}

/** Hosted-runner noise floor committed next to the fixture (trust/noise-floor-hosted.json), if present. */
export function loadNoiseFloor(fixtureDir: string): SelftestResult['noiseFloor'] | undefined {
  const f = path.join(path.resolve(fixtureDir), 'noise-floor-hosted.json');
  if (!fs.existsSync(f)) return undefined;
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  const n = j.noiseFloor;
  if (n?.status !== 'measured') return undefined;
  const env = `${j.runner}, iOS ${j.ios}, ${j.xcode}, ${j.device}, ${j.appearance} mode (${j.source})`;
  return {
    status: 'measured',
    note: `The original was captured ${n.captures} times per screen on ${env} and compared with itself: worst ink match ${n.worstInkMatch}%, largest diff cluster ${n.worstClusterPx} px², worst frame delta ${n.worstFrameDeltaPt} pt. Measured on iOS ${j.ios}; the committed local proof ran on iOS 26.4. Dark mode not measured here.`,
    environment: env,
    worstInkMatch: n.worstInkMatch,
    worstClusterPx: n.worstClusterPx,
    worstFrameDeltaPt: n.worstFrameDeltaPt,
    captures: n.captures,
    screens: n.items.length,
  };
}

export function selftestCommand(o: SelftestOptions): number {
  // The gating self-test (CI, --min-catch) keeps placeholder elements in the fixture (#514). Reported-only line of the earlier
  // set without them (docs/trust/selftest-no-placeholders.md): RWA_SELFTEST_PLACEHOLDERS=0.
  const fx = loadFixture(o.fixture, { placeholders: process.env.RWA_SELFTEST_PLACEHOLDERS !== '0' });
  // Research knobs, not CLI surface (docs/trust/aa-tolerance.md): RWA_SELFTEST_EDGE_BAND=<px> [RWA_SELFTEST_EDGE_SHAPE=cross] [RWA_SELFTEST_EDGE_MATCH=<0-1>]
  const band = Number(process.env.RWA_SELFTEST_EDGE_BAND ?? 0);
  if (band > 0) {
    fx.ctx.edgeBandPx = band;
    if (process.env.RWA_SELFTEST_EDGE_SHAPE === 'cross') fx.ctx.edgeBandShape = 'cross';
    if (process.env.RWA_SELFTEST_EDGE_MATCH)
      fx.ctx.edgeMatchShare = Number(process.env.RWA_SELFTEST_EDGE_MATCH);
  }
  // Research knob (docs/trust/ink-consistency.md): RWA_SELFTEST_FLAT_SWAPS=1
  if (process.env.RWA_SELFTEST_FLAT_SWAPS === '1') fx.ctx.countFlatSwaps = true;
  const result = runSelftest(fx, o.toolVersion, loadNoiseFloor(o.fixture));
  const text = `${JSON.stringify(result, null, 2)}\n`;
  if (o.out) {
    fs.mkdirSync(path.resolve(o.out), { recursive: true });
    fs.writeFileSync(path.join(o.out, 'selftest.json'), text);
    fs.writeFileSync(path.join(o.out, 'selftest.md'), renderMarkdown(result));
    fs.writeFileSync(path.join(o.out, 'trust-card.svg'), renderSvg(result));
    info(`${c.green('wrote')} ${path.join(o.out, 'selftest.json')}, selftest.md, trust-card.svg`);
  }
  if (o.svg) fs.writeFileSync(path.resolve(o.svg), renderSvg(result));
  if (o.json) console.log(text);
  else if (o.md) process.stdout.write(renderMarkdown(result));
  else console.log(formatSummary(result));

  const problems = selftestProblems(result, o, text);
  for (const f of (o.docs ?? '').split(',').filter(Boolean)) {
    const file = path.resolve(f);
    const current = fs.readFileSync(file, 'utf8');
    const next = applyBlocks(current, result);
    if (o.out) {
      if (next !== current) fs.writeFileSync(file, next);
    } else if (next !== current)
      problems.push(
        `${f} has stale trust numbers: run \`rwa selftest --out docs/trust --docs ${o.docs}\` and commit`,
      );
  }
  // The other comparators (accessibility, ...) are measured on the same fixture: their own catch and false-alarm rates.
  const comparatorStatus =
    o.json || o.md
      ? 0
      : conformanceRun({
          fixture: o.fixture,
          outDir: o.out,
          committedDir: o.check ? path.dirname(path.resolve(o.check)) : undefined,
          brief: true,
        });
  for (const p of problems) info(c.red(`selftest: ${p}`));
  return problems.length || comparatorStatus ? 2 : 0;
}

/** A release bump changes `toolVersion` only; that alone must not make the committed result stale. */
function withoutToolVersion(json: string): string {
  return json.replace(/^\s*"toolVersion": "[^"]*",?\n/m, '');
}
