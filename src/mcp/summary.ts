import fs from 'node:fs';
import path from 'node:path';

import { findConfig, loadConfig } from '../core/config.js';
import { loadRuns, type RunRecord } from '../core/records.js';
import { findApiConfig, loadApiConfig } from '../modes/api/config.js';

export type Sev = 'high' | 'medium' | 'low';
const RANK: Record<Sev, number> = { high: 0, medium: 1, low: 2 };

export interface BriefFinding {
  id: string;
  severity: Sev;
  area: string;
  summary: string;
  fix: string;
}

export interface ReportSummary {
  source: string;
  kind: 'app' | 'api';
  verdict: 'pass' | 'fail' | 'unknown';
  totals: Record<string, number>;
  /** Highest severity first; at most `limit`. */
  findings: BriefFinding[];
  omitted: number;
  next: string;
}

const STATUS_SEV: Record<string, Sev> = { fail: 'high', close: 'medium', candidate: 'low' };

/** App mode: one finding per screen that is not PASS, from its latest run record. */
export function summarizeRuns(latest: Map<string, RunRecord>, source: string, limit: number): ReportSummary {
  const all: BriefFinding[] = [];
  const totals: Record<string, number> = { screens: latest.size, pass: 0, candidate: 0, close: 0, fail: 0 };
  for (const [name, r] of latest) {
    totals[r.status] = (totals[r.status] ?? 0) + 1;
    if (r.status === 'pass') continue;
    const off = r.offsets
      .slice(0, 3)
      .map(
        (o) =>
          `solid diff at x=${o.cluster.x},y=${o.cluster.y} ${o.cluster.w}x${o.cluster.h}px (${o.cluster.pixels}px2): shifting it by dx=${o.dx},dy=${o.dy}px would improve the match by ${o.improvement}`,
      )
      .join('; ');
    const f = r.frames;
    const frameNote =
      f && (f.missing > 0 || f.worstDeltaPt > 0)
        ? `elements: ${f.matched}/${f.rnElements} matched, ${f.missing} missing, worst frame delta ${f.worstDeltaPt}pt. `
        : '';
    all.push({
      id: `screen:${name}`,
      severity: STATUS_SEV[r.status] ?? 'medium',
      area: 'screen',
      summary: `${name} (${r.route}) is ${r.status.toUpperCase()}, ink match ${r.pixel.inkMatch}%: ${r.reasons.join('; ') || 'below threshold'}`,
      fix: `${frameNote}${off || 'Compare against the reference image in the run folder and fix the largest difference first.'} Do not change thresholds, masks or flats.`,
    });
  }
  all.sort((a, b) => RANK[a.severity] - RANK[b.severity] || a.id.localeCompare(b.id));
  const fails = all.length;
  return {
    source,
    kind: 'app',
    verdict: latest.size === 0 ? 'unknown' : fails === 0 ? 'pass' : 'fail',
    totals,
    findings: all.slice(0, limit),
    omitted: Math.max(0, all.length - limit),
    next:
      fails === 0
        ? 'All screens PASS.'
        : 'Fix the first finding, then call parity_app for that screen again until it is PASS.',
  };
}

/** API mode: agent findings.json (rewrite-anything/api-findings@0). */
export function summarizeApiFindings(j: any, source: string, limit: number): ReportSummary {
  const real = ((j.findings ?? []) as any[]).filter((f) => !f.noise && !f.cascade && !f.waiver);
  real.sort(
    (a, b) => RANK[a.severity as Sev] - RANK[b.severity as Sev] || String(a.id).localeCompare(String(b.id)),
  );
  return {
    source,
    kind: 'api',
    verdict: j.verdict === 'pass' ? 'pass' : j.verdict === 'fail' ? 'fail' : 'unknown',
    totals: {
      requests: j.totals?.requests ?? 0,
      ...(j.totals?.findings ?? {}),
      noise: j.totals?.noise ?? 0,
      cascade: j.totals?.cascade ?? 0,
      waived: j.totals?.waived ?? 0,
    },
    findings: real.slice(0, limit).map((f) => ({
      id: f.id,
      severity: f.severity,
      area: f.area,
      summary: f.summary,
      fix: f.fixHint,
    })),
    omitted: Math.max(0, real.length - limit),
    next: j.howToLoop ?? 'Fix the findings in order and run parity_api again.',
  };
}

/** A parity report v0 file (either mode): one finding per result that is not PASS. */
export function summarizeParityReport(j: any, source: string, limit: number): ReportSummary {
  const results = (j.results ?? []) as any[];
  const bad = results.filter((r) => r.status !== 'pass');
  const all: BriefFinding[] = bad.map((r) => ({
    id: String(r.id),
    severity: STATUS_SEV[r.status] ?? 'medium',
    area: j.mode ?? 'app',
    summary: `${r.id} is ${String(r.status).toUpperCase()}${r.metrics?.inkMatch !== undefined ? `, ink match ${r.metrics.inkMatch}%` : ''}`,
    fix: 'Re-run the parity command for this item and read its findings; do not edit thresholds or waivers.',
  }));
  all.sort((a, b) => RANK[a.severity] - RANK[b.severity] || a.id.localeCompare(b.id));
  return {
    source,
    kind: j.mode === 'api' ? 'api' : 'app',
    verdict: j.summary?.verdict === 'pass' ? 'pass' : j.summary?.verdict === 'fail' ? 'fail' : 'unknown',
    totals: { ...(j.summary ?? {}), verdict: undefined } as Record<string, number>,
    findings: all.slice(0, limit),
    omitted: Math.max(0, all.length - limit),
    next: all.length ? 'Fix the first finding, then re-run parity for it.' : 'Everything passes.',
  };
}

export function summarizeFile(file: string, limit: number): ReportSummary {
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (typeof j.schema === 'string' && j.schema.includes('api-findings'))
    return summarizeApiFindings(j, file, limit);
  if (j.results && j.summary) return summarizeParityReport(j, file, limit);
  throw new Error(
    `${file} is not a rewrite-anything report (expected a parity report v0 or an API findings.json)`,
  );
}

export interface Located {
  kind: 'api-findings' | 'app-runs';
  file?: string;
  config?: string;
}

/** Finds the newest report of the project at `cwd`: app run records (config), else API findings.json. */
export function locateLatest(cwd: string, config?: string): Located | undefined {
  const candidates: { t: number; l: Located }[] = [];
  const appCfg = config ? path.resolve(cwd, config) : findConfig(cwd);
  if (appCfg && fs.existsSync(appCfg)) {
    try {
      const cfg = loadConfig(appCfg);
      const runs = path.join(cfg.outDir, 'runs');
      if (fs.existsSync(runs))
        candidates.push({ t: fs.statSync(runs).mtimeMs, l: { kind: 'app-runs', config: appCfg } });
    } catch {
      /* not an app config */
    }
  }
  const api = findApiConfig(cwd);
  const outs = new Set<string>([path.join(cwd, '.rewrite-anything', 'api')]);
  if (api) {
    try {
      outs.add(loadApiConfig(api.file, cwd).outDir);
    } catch {
      /* ignore */
    }
  }
  for (const o of outs) {
    const f = path.join(o, 'findings.json');
    if (fs.existsSync(f))
      candidates.push({ t: fs.statSync(f).mtimeMs, l: { kind: 'api-findings', file: f } });
  }
  candidates.sort((a, b) => b.t - a.t);
  return candidates[0]?.l;
}

export function latestRuns(cfgFile: string): Map<string, RunRecord> {
  const cfg = loadConfig(cfgFile);
  const out = new Map<string, RunRecord>();
  for (const [name, runs] of loadRuns(cfg)) if (runs.length) out.set(name, runs[runs.length - 1]);
  return out;
}

export function summarize(
  cwd: string,
  o: { report?: string; config?: string; limit?: number },
): ReportSummary {
  const limit = o.limit ?? 15;
  if (o.report) return summarizeFile(path.resolve(cwd, o.report), limit);
  const loc = locateLatest(cwd, o.config);
  if (!loc)
    throw new Error(
      'no report found. Run parity_app or parity_api first, or pass `report` (a parity-report.v0.json or an API findings.json).',
    );
  if (loc.kind === 'api-findings' && loc.file) return summarizeFile(loc.file, limit);
  return summarizeRuns(latestRuns(loc.config as string), loc.config as string, limit);
}
