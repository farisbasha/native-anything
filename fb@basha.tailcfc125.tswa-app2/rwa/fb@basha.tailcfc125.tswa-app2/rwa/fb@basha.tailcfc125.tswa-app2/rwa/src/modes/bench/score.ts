import type { Finding } from '../api/findings.js';
import type { SuiteScore, TaskCard } from './types.js';

/**
 * Parity score of one suite. Every request starts with full credit; each counted finding takes its severity weight,
 * a finding in a `fatalCategories` category (a wrong status code) costs the whole request, a request is capped
 * at `maxRequestPenalty` (so one broken endpoint cannot sink the score by itself), and the loss is a share of that cap. Noise (the reference differs from itself) and waived findings are not counted. Cascades ARE
 * counted: the parity report hides them to tell an agent what to fix first, but for scoring a request that cannot even
 * be made because an earlier step failed is a failed request (it costs the whole request) (otherwise a server that answers 404 to everything
 * would score as "clean" on everything downstream of its first failure).
 */
export function scoreSuite(
  findings: Finding[],
  requestIds: string[],
  rules: TaskCard['scoring'],
  referenceNoise = 0,
): SuiteScore {
  const penalty = new Map<string, number>();
  const sev = { high: 0, medium: 0, low: 0 };
  const byCategory: Record<string, number> = {};
  let noise = 0;
  let cascade = 0;
  for (const f of findings) {
    if (f.noise) noise++;
    if (f.cascade && !f.noise && !f.waiver) cascade++;
    if (f.noise || f.waiver) continue;
    sev[f.severity]++;
    byCategory[`${f.area}:${f.category}`] = (byCategory[`${f.area}:${f.category}`] ?? 0) + 1;
    const fatal = f.cascade || rules.fatalCategories.includes(f.category);
    penalty.set(
      f.step,
      (penalty.get(f.step) ?? 0) + (fatal ? rules.maxRequestPenalty : rules.severity[f.severity]),
    );
  }
  const ids = new Set(requestIds);
  let loss = 0;
  let failing = 0;
  for (const id of ids) {
    const p = penalty.get(id) ?? 0;
    if (p > 0) failing++;
    loss += Math.min(1, p / rules.maxRequestPenalty);
  }
  const n = ids.size;
  return {
    requests: n,
    passing: n - failing,
    failing,
    findings: sev,
    byCategory,
    excluded: { noise },
    cascadeCounted: cascade,
    referenceNoise,
    score: n === 0 ? 0 : round1((100 * (n - loss)) / n),
  };
}

export const round1 = (x: number): number => Math.round(x * 10) / 10;

export function combine(visible: number, hidden: number, w: TaskCard['scoring']['weights']) {
  const total = round1((visible * w.visible + hidden * w.hidden) / (w.visible + w.hidden));
  return { total, visible, hidden, gap: round1(visible - hidden) };
}
