import fs from 'node:fs';
import path from 'node:path';

import type { NativeAnyConfig } from '../config.js';
import { DEFAULT_THRESHOLDS, type Thresholds } from '../scoring.js';
import { BUILTIN_WAIVERS } from './builtin.js';
import type { WaiverEntry } from './types.js';

export type AuditStatus = 'ok' | 'fail' | 'warn';

export interface AuditRow {
  id: string;
  kind: string;
  origin: 'builtin' | 'config' | 'ledger';
  scope: string;
  what: string;
  justification: string;
  risk?: string;
  status: AuditStatus;
  problems: string[];
}

export interface AuditResult {
  schema: 'rewrite-anything/waiver-audit@0';
  config: string;
  rows: AuditRow[];
  counts: { total: number; ok: number; warn: number; fail: number };
  /** true = nothing failed (warnings allowed unless strict). */
  pass: boolean;
}

export interface AuditOptions {
  /** Directory the evidence run records live in, relative to the config root. */
  evidenceDir?: string;
  strict?: boolean;
  /** Parity report (parsed) whose waivers are checked too. */
  report?: { waivers?: { id: string; reason?: string }[] } | null;
}

const PLACEHOLDER = /^(todo|tbd|fixme|n\/?a|none|nothing|-+|\.+|xxx|lorem.*|because|needed|required)[.!]*$/i;
const MIN_WORDS = 6;
const MIN_CHARS = 30;

/** Why a justification is not acceptable, or null when it is. */
export function justificationProblem(text: string | undefined): string | null {
  const t = (text ?? '').trim();
  if (!t) return 'justification is empty';
  if (PLACEHOLDER.test(t) || /\b(todo|tbd|fixme)\b/i.test(t))
    return `justification is a placeholder ("${t.slice(0, 40)}")`;
  if (t.length < MIN_CHARS || t.split(/\s+/).length < MIN_WORDS)
    return `justification is too short to explain anything (${t.length} chars, ${t.split(/\s+/).length} words; need ${MIN_CHARS} / ${MIN_WORDS})`;
  return null;
}

/** Everything the config uses that needs a ledger entry, with the id the entry must carry. */
export function declaredByConfig(
  cfg: NativeAnyConfig,
): { id: string; kind: WaiverEntry['kind']; what: string }[] {
  const out: { id: string; kind: WaiverEntry['kind']; what: string }[] = [];
  if (Array.isArray(cfg.flats) && cfg.flats.length)
    out.push({
      id: 'flats',
      kind: 'flats',
      what: `flat colours excluded from the ink score: ${cfg.flats.join(', ')}`,
    });
  for (const s of cfg.screens) {
    if (s.masks?.length)
      out.push({
        id: `mask:${s.name}`,
        kind: 'mask',
        what: `${s.masks.length} region(s) ignored on ${s.name} (pt): ${JSON.stringify(s.masks)}`,
      });
    if (s.ignoreLabels?.length)
      out.push({
        id: `ignore-labels:${s.name}`,
        kind: 'ignore-labels',
        what: `labels skipped in the frame check on ${s.name}: ${s.ignoreLabels.join(', ')}`,
      });
  }
  if (cfg.web?.pixelBudget && cfg.web.pixelBudget.maxDiffPx !== undefined)
    out.push({
      id: 'web-pixel-budget',
      kind: 'threshold',
      what: `web pixel budget = ${cfg.web.pixelBudget.maxDiffPx} px per state (strict default: the measured noise floor of the original, 0 px for a clean one)`,
    });
  for (const k of Object.keys(DEFAULT_THRESHOLDS) as (keyof Thresholds)[]) {
    if (cfg.thresholds[k] !== DEFAULT_THRESHOLDS[k])
      out.push({
        id: `threshold:${k}`,
        kind: 'threshold',
        what: `${k} = ${cfg.thresholds[k]} (default ${DEFAULT_THRESHOLDS[k]})`,
      });
  }
  return out;
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.006;

function checkEvidence(w: WaiverEntry, root: string, dir: string): string[] {
  const problems: string[] = [];
  for (const ev of w.evidence ?? []) {
    const file = path.join(root, dir, `${ev.run.replace('/', '-')}.json`);
    if (!fs.existsSync(file)) {
      problems.push(
        `evidence run ${ev.run}: ${path.join(dir, `${ev.run.replace('/', '-')}.json`)} is missing`,
      );
      continue;
    }
    const rec = JSON.parse(fs.readFileSync(file, 'utf8')) as {
      status?: string;
      pixel?: { inkMatch?: number; largestClusterPx?: number };
    };
    if (ev.status !== undefined && rec.status !== ev.status)
      problems.push(`evidence run ${ev.run}: recorded status is ${rec.status}, ledger says ${ev.status}`);
    if (ev.inkMatch !== undefined && !near(rec.pixel?.inkMatch ?? Number.NaN, ev.inkMatch))
      problems.push(
        `evidence run ${ev.run}: recorded ink ${rec.pixel?.inkMatch}%, ledger says ${ev.inkMatch}%`,
      );
    if (ev.largestClusterPx !== undefined && rec.pixel?.largestClusterPx !== ev.largestClusterPx)
      problems.push(
        `evidence run ${ev.run}: recorded cluster ${rec.pixel?.largestClusterPx} px², ledger says ${ev.largestClusterPx} px²`,
      );
  }
  return problems;
}

function checkOffset(w: WaiverEntry, root: string): string[] {
  const problems: string[] = [];
  if (!w.source?.file || !w.source.pattern) {
    problems.push('an offset must say where it lives (source.file and source.pattern)');
    return problems;
  }
  const f = path.resolve(root, w.source.file);
  if (!fs.existsSync(f)) problems.push(`source file ${w.source.file} does not exist`);
  else if (!fs.readFileSync(f, 'utf8').includes(w.source.pattern))
    problems.push(
      `pattern "${w.source.pattern}" is no longer in ${w.source.file}: the offset changed or was removed`,
    );
  if (!w.evidence?.length) problems.push('an offset needs evidence (the recorded runs before and after)');
  return problems;
}

/**
 * Audits every waiver a parity proof relies on: the judge's built-in allowances, everything the
 * config declares (flat colours, masks, ignored labels, threshold overrides) and the project's own
 * ledger (calibrated offsets and other deliberate deviations). Fails on anything undocumented.
 */
export function auditWaivers(cfg: NativeAnyConfig, configFile: string, o: AuditOptions = {}): AuditResult {
  const rows: AuditRow[] = [];
  const ledger = new Map<string, WaiverEntry>();
  const dupes: string[] = [];
  for (const w of cfg.waivers ?? []) {
    if (ledger.has(w.id)) dupes.push(w.id);
    ledger.set(w.id, w);
  }
  const evidenceDir = o.evidenceDir ?? 'trust/runs';

  for (const b of BUILTIN_WAIVERS)
    rows.push({
      id: b.id,
      kind: b.kind,
      origin: 'builtin',
      scope: b.scope,
      what: b.rule,
      justification: b.justification,
      risk: b.risk,
      status: justificationProblem(b.justification) ? 'fail' : 'ok',
      problems: [justificationProblem(b.justification)].filter((x): x is string => !!x),
    });

  const used = new Set<string>();
  for (const d of declaredByConfig(cfg)) {
    used.add(d.id);
    const w = ledger.get(d.id);
    const problems: string[] = [];
    if (!w) problems.push(`${d.id} is used by the config but has no entry in "waivers"`);
    else {
      const p = justificationProblem(w.justification);
      if (p) problems.push(p);
      if (!w.what?.trim()) problems.push('"what" is empty');
    }
    rows.push({
      id: d.id,
      kind: d.kind,
      origin: 'config',
      scope: w?.scope ?? 'unknown',
      what: w?.what || d.what,
      justification: w?.justification ?? '',
      ...(w?.risk ? { risk: w.risk } : {}),
      status: problems.length ? 'fail' : 'ok',
      problems,
    });
  }

  for (const w of ledger.values()) {
    if (used.has(w.id)) continue;
    const problems: string[] = [];
    const warn: string[] = [];
    const p = justificationProblem(w.justification);
    if (p) problems.push(p);
    if (!w.what?.trim()) problems.push('"what" is empty');
    if (w.kind === 'offset') problems.push(...checkOffset(w, cfg.root));
    else if (['flats', 'mask', 'ignore-labels', 'threshold'].includes(w.kind))
      warn.push(`stale: the config no longer uses ${w.id}`);
    if (w.evidence?.length) problems.push(...checkEvidence(w, cfg.root, evidenceDir));
    if (dupes.includes(w.id)) problems.push('duplicate id in "waivers"');
    rows.push({
      id: w.id,
      kind: w.kind,
      origin: 'ledger',
      scope: w.scope,
      what: w.what,
      justification: w.justification,
      ...(w.risk ? { risk: w.risk } : {}),
      status: problems.length ? 'fail' : warn.length ? 'warn' : 'ok',
      problems: [...problems, ...warn],
    });
  }
  // Evidence of config-declared entries is checked too.
  for (const id of used) {
    const w = ledger.get(id);
    if (!w?.evidence?.length) continue;
    const row = rows.find((r) => r.id === id && r.origin === 'config');
    const ev = checkEvidence(w, cfg.root, evidenceDir);
    if (row && ev.length) {
      row.problems.push(...ev);
      row.status = 'fail';
    }
  }

  // Waivers the parity report lists must be explained there too.
  for (const rw of o.report?.waivers ?? []) {
    const known = rows.some((r) => r.id === rw.id || rw.id.replace('-', ':') === r.id);
    const p = justificationProblem(rw.reason);
    if (p && !known)
      rows.push({
        id: rw.id,
        kind: 'other',
        origin: 'ledger',
        scope: 'report',
        what: 'listed in the parity report',
        justification: rw.reason ?? '',
        status: 'fail',
        problems: [`report waiver ${rw.id}: ${p}`],
      });
  }

  if (o.strict) for (const r of rows) if (r.status === 'warn') r.status = 'fail';
  const counts = {
    total: rows.length,
    ok: rows.filter((r) => r.status === 'ok').length,
    warn: rows.filter((r) => r.status === 'warn').length,
    fail: rows.filter((r) => r.status === 'fail').length,
  };
  return {
    schema: 'rewrite-anything/waiver-audit@0',
    config: configFile,
    rows,
    counts,
    pass: counts.fail === 0,
  };
}

export function renderAuditMarkdown(r: AuditResult): string {
  const out = [
    '# Waiver audit',
    '',
    `Config: \`${r.config}\`. ${r.counts.total} waiver(s) and tolerance(s): ${r.counts.ok} ok, ${r.counts.warn} warning(s), ${r.counts.fail} failing.`,
    '',
    '| Id | Where it comes from | Scope | What | Why it is acceptable | What it could hide | Status |',
    '|---|---|---|---|---|---|---|',
  ];
  const cell = (s: string | undefined) => (s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  for (const w of r.rows)
    out.push(
      `| \`${w.id}\` | ${w.origin} | ${cell(w.scope)} | ${cell(w.what)} | ${cell(w.justification)} | ${cell(w.risk) || '-'} | ${w.status.toUpperCase()}${w.problems.length ? `: ${cell(w.problems.join('; '))}` : ''} |`,
    );
  out.push('');
  return out.join('\n');
}
