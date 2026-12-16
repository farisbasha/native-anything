import type { Comparator, ComparatorResult, Finding } from '../comparators/kit.js';

/**
 * {{title}} comparator. TODO(comparator): say in one paragraph what this compares between the original and the port,
 * what it cannot see, and which defects it is meant to catch. Guide: docs/contributing/comparator.md
 */

/** What the comparator needs, as plain data a recorded capture can be turned into. TODO(comparator): replace the toy shape. */
export interface {{pascal}}Input {
  /** Original (reference). */
  ref: string[];
  /** Port (candidate). */
  cand: string[];
}

export const {{camel}}Comparator: Comparator<{{pascal}}Input> = {
  id: '{{id}}',
  description: 'TODO(comparator): one sentence, shown in `rwa conformance` and the report.',
  compare({ ref, cand }): ComparatorResult {
    const findings: Finding[] = [];
    const have = new Set(cand.map((s) => s.trim().toLowerCase()));
    for (const r of ref) {
      if (have.has(r.trim().toLowerCase())) continue;
      findings.push({
        rule: 'missing',
        severity: 'error',
        // `regression` = the original is fine and the port is worse; `inherited` = the original has the problem too.
        scope: 'regression',
        where: r,
        message: `"${r}" exists in the original and not in the port.`,
        hint: 'Add it to the port, or waive it with a reason (rwa waivers).',
      });
    }
    return {
      verdict: findings.some((f) => f.severity === 'error') ? 'fail' : 'pass',
      findings,
      metrics: { ref: ref.length, cand: cand.length, missing: findings.length },
    };
  },
};
