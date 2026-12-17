import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { type Ledger, loadLedgerFor } from '../ledger/ledger.js';
import { checkPack } from '../packs/check.js';
import { listPackDirs, type PackStatus } from '../packs/manifest.js';

/**
 * PR evidence: what a pull request changes about the PROOF, as data. Two checkouts go in (the base commit and the pull
 * request's commit, the second one read but never executed), a short Markdown comment comes out. Nothing here runs code
 * from either tree: files are parsed as JSON or YAML text.
 */

export const EVIDENCE_MARK = '<!-- rewrite-anything-evidence -->';

export interface PackRow {
  id: string;
  base?: PackStatus;
  head?: PackStatus;
  /** `added`, `removed` or `changed` (a file under the pack differs). */
  change: 'added' | 'removed' | 'changed';
}
export interface WaiverDelta {
  file: string;
  added: string[];
  removed: string[];
}
export interface ThresholdDelta {
  file: string;
  key: string;
  base: number | undefined;
  head: number | undefined;
  direction: 'loosened' | 'tightened' | 'changed';
}
export interface VerdictFlip {
  file: string;
  base: string;
  head: string;
  /** Items whose status changed (id, before, after), at most 10. */
  items: { id: string; base: string; head: string }[];
}
export interface SelfTestDelta {
  base: { catchRate?: number; benignFalseAlarms?: number; cleanFalseAlarms?: number; missed: string[] };
  head: { catchRate?: number; benignFalseAlarms?: number; cleanFalseAlarms?: number; missed: string[] };
}
export interface Evidence {
  packs: PackRow[];
  waivers: WaiverDelta[];
  thresholds: ThresholdDelta[];
  flips: VerdictFlip[];
  /** Files that decide verdicts changed (scoring, built-in waivers, comparators, the API comparison). */
  judgeChange: boolean;
  selftest?: SelfTestDelta;
  /** True when there is nothing to say: no comment is posted. */
  empty: boolean;
}

const sha = (b: Buffer | string): string => createHash('sha256').update(b).digest('hex');

function walk(root: string, rel: string, keep: (r: string) => boolean, out: string[] = []): string[] {
  const abs = path.join(root, rel);
  if (!fs.existsSync(abs)) return out;
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === 'work') continue;
    const r = path.posix.join(rel, e.name);
    if (e.isDirectory()) walk(root, r, keep, out);
    else if (e.isFile() && keep(r)) out.push(r);
  }
  return out;
}

/** One hash for a folder: every file's relative path and content. */
function treeHash(root: string, rel: string): string | undefined {
  const abs = path.join(root, rel);
  if (fs.existsSync(abs) && fs.lstatSync(abs).isFile()) return sha(fs.readFileSync(abs));
  const files = walk(root, rel, () => true).sort();
  if (files.length === 0 && !fs.existsSync(path.join(root, rel))) return undefined;
  const h = createHash('sha256');
  for (const f of files) h.update(`${f}\0${sha(fs.readFileSync(path.join(root, f)))}\n`);
  return h.digest('hex');
}

const readJson = (root: string, rel: string): Record<string, unknown> | undefined => {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')) as Record<string, unknown>;
  } catch {
    return undefined;
  }
};

const isConfig = (r: string): boolean => /(^|\/)[^/]*(\.config\.json|\.api\.json)$/.test(r);
const isReport = (r: string): boolean => /(^|\/)(proof|parity)-report\.v0\.json$/.test(r);

/** Waiver ids a config (app or API) declares: its own `waivers`, flats, masks and ignored labels. */
function configWaivers(j: Record<string, unknown>): Set<string> {
  const ids = new Set<string>();
  for (const w of Array.isArray(j.waivers) ? (j.waivers as { id?: string }[]) : [])
    if (w?.id) ids.add(`waiver:${w.id}`);
  if (Array.isArray(j.flats) && j.flats.length) ids.add('flats');
  for (const s of Array.isArray(j.screens)
    ? (j.screens as { name?: string; masks?: unknown[]; ignoreLabels?: unknown[] }[])
    : []) {
    if (s.masks?.length) ids.add(`mask:${s.name}`);
    if (s.ignoreLabels?.length) ids.add(`ignore-labels:${s.name}`);
  }
  return ids;
}

/** Which direction is looser, per threshold. */
const LOOSER_WHEN_LOWER = new Set(['inkMatch', 'closeInkMatch', 'closeFrameShare']);
const LOOSER_WHEN_HIGHER = new Set(['framePt', 'maxClusterPx']);

function reportWaivers(j: Record<string, unknown>): Set<string> {
  return new Set(
    (Array.isArray(j.waivers) ? (j.waivers as { id?: string }[]) : []).map((w) => `waiver:${w.id}`),
  );
}

function statusOf(j: Record<string, unknown>): { verdict: string; items: Map<string, string> } {
  const verdict = String((j.summary as { verdict?: string } | undefined)?.verdict ?? 'unknown');
  const items = new Map<string, string>();
  for (const r of Array.isArray(j.results) ? (j.results as { id?: string; status?: string }[]) : [])
    if (r.id) items.set(r.id, String(r.status));
  return { verdict, items };
}

const JUDGE_PATHS = [
  'src/core/scoring.ts',
  'src/core/waivers/builtin.ts',
  'src/modes/app/comparators',
  'src/modes/app/structural',
  'src/modes/app/web-pixel.ts',
  'src/modes/app/web-pixel-local.ts',
  'src/modes/api/compare',
  'src/modes/api/findings.ts',
  'src/modes/app/selftest',
];

function selftestOf(root: string): SelfTestDelta['base'] | undefined {
  const j = readJson(root, 'docs/trust/selftest.json') as
    | {
        summary?: {
          planted?: { catchRate?: number };
          benign?: { falseAlarms?: number };
          clean?: { falseAlarms?: number };
          missedIds?: string[];
        };
      }
    | undefined;
  if (!j?.summary) return undefined;
  return {
    catchRate: j.summary.planted?.catchRate,
    benignFalseAlarms: j.summary.benign?.falseAlarms,
    cleanFalseAlarms: j.summary.clean?.falseAlarms,
    missed: [...(j.summary.missedIds ?? [])].sort(),
  };
}

export interface EvidenceOptions {
  ledger?: Ledger;
  now?: Date;
}

/** Compares two repository checkouts. Pure with respect to both trees. */
export function computeEvidence(baseRoot: string, headRoot: string, o: EvidenceOptions = {}): Evidence {
  const ledger = o.ledger ?? loadLedgerFor(baseRoot);
  const status = (root: string, id: string): PackStatus | undefined => {
    const dir = path.join(root, 'packs', id);
    const manifest = path.join(dir, 'pack.yaml');
    // the pull request's tree is untrusted data: never follow a symlink out of it
    if (
      !fs.existsSync(manifest) ||
      fs.lstatSync(manifest).isSymbolicLink() ||
      fs.lstatSync(dir).isSymbolicLink()
    )
      return undefined;
    return checkPack(dir, { ledger, now: o.now }).effective;
  };
  // packs
  const ids = new Set([...listPackDirs(baseRoot), ...listPackDirs(headRoot)].map((d) => path.basename(d)));
  const packs: PackRow[] = [];
  for (const id of [...ids].sort()) {
    const b = treeHash(baseRoot, `packs/${id}`);
    const h = treeHash(headRoot, `packs/${id}`);
    if (b === h) continue;
    packs.push({
      id,
      base: status(baseRoot, id),
      head: status(headRoot, id),
      change: !b ? 'added' : !h ? 'removed' : 'changed',
    });
  }
  // configs: waivers and thresholds
  const waivers: WaiverDelta[] = [];
  const thresholds: ThresholdDelta[] = [];
  const configFiles = new Set([
    ...walk(baseRoot, 'examples', isConfig),
    ...walk(headRoot, 'examples', isConfig),
  ]);
  for (const f of [...configFiles].sort()) {
    const b = readJson(baseRoot, f);
    const h = readJson(headRoot, f);
    const bw = b ? configWaivers(b) : new Set<string>();
    const hw = h ? configWaivers(h) : new Set<string>();
    const added = [...hw].filter((x) => !bw.has(x)).sort();
    const removed = [...bw].filter((x) => !hw.has(x)).sort();
    if (added.length || removed.length) waivers.push({ file: f, added, removed });
    const bt = (b?.thresholds ?? {}) as Record<string, number>;
    const ht = (h?.thresholds ?? {}) as Record<string, number>;
    for (const k of [...new Set([...Object.keys(bt), ...Object.keys(ht)])].sort()) {
      if (bt[k] === ht[k]) continue;
      const dir =
        bt[k] === undefined || ht[k] === undefined
          ? 'changed'
          : LOOSER_WHEN_LOWER.has(k)
            ? ht[k] < bt[k]
              ? 'loosened'
              : 'tightened'
            : LOOSER_WHEN_HIGHER.has(k)
              ? ht[k] > bt[k]
                ? 'loosened'
                : 'tightened'
              : 'changed';
      thresholds.push({ file: f, key: k, base: bt[k], head: ht[k], direction: dir });
    }
  }
  // committed reports: waivers added, verdict and item flips
  const flips: VerdictFlip[] = [];
  const reportFiles = new Set([
    ...walk(baseRoot, 'examples', isReport),
    ...walk(headRoot, 'examples', isReport),
  ]);
  for (const f of [...reportFiles].sort()) {
    const b = readJson(baseRoot, f);
    const h = readJson(headRoot, f);
    if (b && h) {
      const bw = reportWaivers(b);
      const hw = reportWaivers(h);
      const added = [...hw].filter((x) => !bw.has(x)).sort();
      const removed = [...bw].filter((x) => !hw.has(x)).sort();
      if (added.length || removed.length) waivers.push({ file: f, added, removed });
      const sb = statusOf(b);
      const sh = statusOf(h);
      const items = [...sh.items]
        .filter(([id, st]) => sb.items.has(id) && sb.items.get(id) !== st)
        .map(([id, st]) => ({ id, base: sb.items.get(id) as string, head: st }));
      if (sb.verdict !== sh.verdict || items.some((i) => i.base === 'pass' || i.head === 'pass'))
        flips.push({ file: f, base: sb.verdict, head: sh.verdict, items: items.slice(0, 10) });
    }
  }
  // judge files
  const judgeChange = JUDGE_PATHS.some((p) => treeHash(baseRoot, p) !== treeHash(headRoot, p));
  let selftest: SelfTestDelta | undefined;
  const sb = selftestOf(baseRoot);
  const sh = selftestOf(headRoot);
  if (sb && sh && JSON.stringify(sb) !== JSON.stringify(sh)) selftest = { base: sb, head: sh };
  const empty =
    packs.length === 0 &&
    waivers.length === 0 &&
    thresholds.length === 0 &&
    flips.length === 0 &&
    !judgeChange &&
    !selftest;
  return { packs, waivers, thresholds, flips, judgeChange, selftest, empty };
}

const n = (v: number | undefined): string => (v === undefined ? 'n/a' : String(v));

/** The sticky comment. Short: one section per kind of change, nothing for what did not change. */
export function renderEvidence(e: Evidence): string {
  const out: string[] = [EVIDENCE_MARK, '### Proof evidence', ''];
  if (e.empty)
    return `${out.join('\n')}This pull request changes no pack, waiver, threshold, committed verdict or judge file.\n`;
  if (e.packs.length) {
    out.push(
      "**Packs changed** (status computed from the [proof ledger](docs/proof-ledger.md), as of the base commit's ledger)",
      '',
      '| Pack | Change | Status before | Status after |',
      '| --- | --- | --- | --- |',
    );
    for (const p of e.packs)
      out.push(
        `| ${p.id} | ${p.change} | ${p.base ?? '-'} | ${p.head ?? '-'}${p.base && p.head && p.base !== p.head ? ' (changed)' : ''} |`,
      );
    out.push('');
  }
  const added = e.waivers.reduce((a, w) => a + w.added.length, 0);
  const removed = e.waivers.reduce((a, w) => a + w.removed.length, 0);
  if (added || removed) {
    out.push(
      `**Waivers: ${added} added, ${removed} removed.** Every waiver needs a justification (\`rwa waivers audit\`); an added waiver hides a difference from the judge.`,
      '',
    );
    for (const w of e.waivers) {
      for (const a of w.added) out.push(`- added \`${a}\` in \`${w.file}\``);
      for (const r of w.removed) out.push(`- removed \`${r}\` from \`${w.file}\``);
    }
    out.push('');
  }
  if (e.thresholds.length) {
    out.push(
      '**Thresholds changed**',
      '',
      '| File | Threshold | Before | After | |',
      '| --- | --- | --- | --- | --- |',
    );
    for (const t of e.thresholds)
      out.push(
        `| ${t.file} | ${t.key} | ${n(t.base)} | ${n(t.head)} | ${t.direction === 'loosened' ? '**loosened**' : t.direction} |`,
      );
    out.push('');
  }
  if (e.flips.length) {
    out.push('**Committed verdicts changed**', '');
    for (const f of e.flips) {
      out.push(
        `- \`${f.file}\`: verdict ${f.base} to ${f.head}${f.items.length ? `; ${f.items.map((i) => `${i.id} ${i.base} to ${i.head}`).join(', ')}` : ''}`,
      );
    }
    out.push('');
  }
  if (e.judgeChange || e.selftest) {
    out.push('**Judge change**', '');
    if (e.selftest) {
      const { base: b, head: h } = e.selftest;
      out.push('| Self-test | Before | After |', '| --- | --- | --- |');
      out.push(`| Planted defects caught | ${n(b.catchRate)} % | ${n(h.catchRate)} % |`);
      out.push(`| False alarms on benign changes | ${n(b.benignFalseAlarms)} | ${n(h.benignFalseAlarms)} |`);
      out.push(`| False alarms on clean pairs | ${n(b.cleanFalseAlarms)} | ${n(h.cleanFalseAlarms)} |`);
      const newMissed = h.missed.filter((m) => !b.missed.includes(m));
      const nowCaught = b.missed.filter((m) => !h.missed.includes(m));
      if (newMissed.length) out.push('', `Newly missed: ${newMissed.join(', ')}`);
      if (nowCaught.length) out.push('', `Newly caught: ${nowCaught.join(', ')}`);
    } else
      out.push(
        'Files that decide verdicts changed, but `docs/trust/selftest.json` did not: run `rwa selftest` and commit the table, CI compares it.',
      );
    out.push('');
  }
  return `${out.join('\n').trimEnd()}\n`;
}
