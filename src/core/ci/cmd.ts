import fs from 'node:fs';
import path from 'node:path';

import { loadLedgerFor } from '../ledger/ledger.js';
import { validateParityReport } from '../schema/validate.js';
import { c, info } from '../util/log.js';
import { badgeFor, renderBadgeSvg, shieldsEndpoint } from './badge.js';
import { computeEvidence, renderEvidence } from './evidence.js';
import { FAIL_ON, type FailOn, failsOn, renderComment, summarize } from './summary.js';

export interface CiOptions {
  failOn?: string;
  tag?: string;
  boardUrl?: string;
  out?: string;
  json?: boolean;
  name?: string;
  label?: string;
  /** `ci evidence`: the base checkout, the pull request checkout (data only), the proof ledger folder. */
  base?: string;
  head?: string;
  ledger?: string;
}

function readReport(file: string | undefined): Record<string, unknown> {
  if (!file) throw new Error('name a parity report (v0) file');
  const report = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  const errs = validateParityReport(report);
  if (errs.length) throw new Error(`${file} is not a valid parity report:\n  - ${errs.join('\n  - ')}`);
  return report;
}

function failOnOf(v: string | undefined): FailOn {
  const f = (v ?? 'high') as FailOn;
  if (!FAIL_ON.includes(f)) throw new Error(`--fail-on must be ${FAIL_ON.join(', ')}`);
  return f;
}

/**
 * `rwa ci check <report>`: validate, summarise, decide. Writes the sticky comment body to --out,
 * prints the summary as JSON with --json. Exit 0 ok, 2 the report fails the --fail-on threshold, 1 invalid.
 */
export function ciCommand(rest: string[], o: CiOptions): number {
  const [sub, file] = rest;
  if (sub === 'evidence') return evidenceCommand(o);
  if (sub !== 'check')
    throw new Error(
      'usage: rwa ci check <parity-report.json> [--fail-on high|medium|any|none] [--out comment.md] [--tag t] [--board-url u] [--json]\n       rwa ci evidence --base <dir> --head <dir> [--out comment.md] [--ledger <dir>] [--json]',
    );
  const failOn = failOnOf(o.failOn);
  const sum = summarize(readReport(file));
  const failed = failsOn(sum, failOn);
  if (o.out)
    fs.writeFileSync(path.resolve(o.out), renderComment(sum, { tag: o.tag, failOn, boardUrl: o.boardUrl }));
  if (o.json) console.log(JSON.stringify({ ...sum, failOn, failed }, null, 2));
  info(
    `${sum.verdict === 'pass' ? c.green('PARITY') : c.red('NOT AT PARITY')}: ${sum.headline}; ${sum.high} high, ${sum.medium} medium, ${sum.low} low; ${failed ? c.red(`fails --fail-on ${failOn}`) : c.green(`ok for --fail-on ${failOn}`)}`,
  );
  return failed ? 2 : 0;
}

/**
 * `rwa ci evidence --base <checkout> --head <checkout>`: what a pull request changes about the proof (packs and their
 * computed status, waivers added or removed, thresholds loosened, committed verdicts that flipped, the judge self-test
 * table). Reads both trees as data. Writes the sticky comment to --out; exit 0 always (it informs, it does not gate).
 */
function evidenceCommand(o: CiOptions): number {
  if (!o.base || !o.head) throw new Error('rwa ci evidence needs --base <dir> and --head <dir>');
  const base = path.resolve(o.base);
  const head = path.resolve(o.head);
  const ledger = loadLedgerFor(base, o.ledger);
  const ev = computeEvidence(base, head, { ledger });
  const md = renderEvidence(ev);
  if (o.out) fs.writeFileSync(path.resolve(o.out), md);
  if (o.json) console.log(JSON.stringify(ev, null, 2));
  else if (!o.out) process.stdout.write(md);
  info(ev.empty ? 'no proof-relevant change' : 'proof-relevant changes found');
  return 0;
}

/** `rwa badge <report> [--out dir] [--name base]`: SVG + shields.io endpoint JSON. */
export function badgeCommand(rest: string[], o: CiOptions): number {
  const sum = summarize(readReport(rest[0]));
  const badge = badgeFor(sum);
  if (o.label) badge.label = o.label;
  const dir = path.resolve(o.out ?? '.');
  fs.mkdirSync(dir, { recursive: true });
  const base = o.name ?? (sum.mode === 'api' ? 'api-parity' : 'parity');
  const svg = path.join(dir, `${base}.svg`);
  const json = path.join(dir, `${base}.json`);
  fs.writeFileSync(svg, renderBadgeSvg(badge));
  fs.writeFileSync(json, `${JSON.stringify(shieldsEndpoint(badge), null, 2)}\n`);
  info(`${c.green('wrote')} ${svg} and ${path.basename(json)}  (${badge.label}: ${badge.message})`);
  return 0;
}
