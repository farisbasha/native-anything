import type { Waiver } from './types.js';

export type FindingArea = 'response' | 'db' | 'sink' | 'permission';
export type Severity = 'high' | 'medium' | 'low';

/** One difference between OLD and NEW, with what an agent needs to fix it. */
export interface Finding {
  /** Stable id: `area:step:category[:key]`. The same defect gets the same id on every run. */
  id: string;
  area: FindingArea;
  severity: Severity;
  /** Corpus request id (response, permission), logical table (db) or sink name. */
  step: string;
  category: string;
  summary: string;
  /** One sentence telling an agent what to change in NEW. */
  fixHint: string;
  /** What each side showed (small, redacted). */
  evidence: { old?: unknown; new?: unknown };
  /** The request that shows it, with credentials removed. */
  repro?: {
    method: string;
    path: string;
    headers?: Record<string, string>;
    body?: string;
    /** Only for a request that differs per side (`sides`): what OLD was sent; the fields above are what NEW was sent. */
    old?: { method: string; path: string; headers?: Record<string, string>; body?: string };
  };
  /** The same difference appeared between two runs of OLD: not attributable to the rewrite. */
  noise?: boolean;
  /** NEW or OLD lacked a value an earlier step should have captured. Fix the earlier step first. */
  cascade?: boolean;
  /** Waiver id that excuses this finding. */
  waiver?: string;
}

export const SEVERITY_RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 };

const globToRe = (g: string) =>
  new RegExp(`^${g.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);

/** Returns the first waiver that covers a finding, if any. A finding without a waiver is never silent. */
export function waiverFor(f: Finding, waivers: Waiver[]): Waiver | undefined {
  return waivers.find(
    (w) =>
      (!w.area || w.area === '*' || w.area === f.area) &&
      (!w.step || globToRe(w.step).test(f.step)) &&
      (!w.category || w.category === f.category) &&
      (!w.match || f.summary.includes(w.match)),
  );
}

/** Marks findings excused by a waiver. Returns the ids of waivers that matched nothing (stale). */
export function applyWaivers(findings: Finding[], waivers: Waiver[]): { unused: string[] } {
  const used = new Set<string>();
  for (const f of findings) {
    const w = waiverFor(f, waivers);
    if (w) {
      f.waiver = w.id;
      used.add(w.id);
    }
  }
  return { unused: waivers.filter((w) => !used.has(w.id)).map((w) => w.id) };
}

/** Findings that count against the verdict. */
export const counts = (f: Finding): boolean => !f.waiver && !f.noise && !f.cascade;
