import fs from 'node:fs';

import { type Issue, issue } from './issues.js';
import { insideRoot } from './layout.js';
import { type Plan, sharedGlobs, unitGlobs } from './plan.js';
import { matchesAny } from './routes.js';

export interface MappingRow {
  unit: string;
  source: string;
  target: string;
  rules?: string[];
  unverified?: boolean;
  note?: string;
}

export interface Mapping {
  schema: 'rewrite-anything/mapping@0';
  rows: MappingRow[];
  local_rules?: { id: string; file: string; run: string }[];
}

export interface MappingContext {
  plan?: Plan;
  /** True when a rule id resolves (the rules engine); omitted = ids are only checked for their form. */
  ruleExists?: (id: string) => boolean;
}

/** Gate G12: rows point at real files, real units and real rules; rows with no rule say unverified. */
export function checkMapping(m: Mapping, root: string, ctx: MappingContext = {}): Issue[] {
  const out: Issue[] = [];
  const units = new Map((ctx.plan?.units ?? []).map((u) => [u.id, u]));
  if (!ctx.plan)
    out.push(
      issue(
        'no-plan',
        '',
        'no plan.json found, so unit ids were not checked',
        'Keep mapping.json in .rewrite-anything/ next to plan.json.',
        'warning',
      ),
    );
  for (const [i, r] of m.rows.entries()) {
    const at = `/rows/${i}`;
    const u = units.get(r.unit);
    if (ctx.plan && !u)
      out.push(
        issue(
          'unknown-unit',
          `${at}/unit`,
          `"${r.unit}" is not a unit in plan.json`,
          'Use a unit id from plan.json.',
        ),
      );
    for (const key of ['source', 'target'] as const) {
      const abs = insideRoot(root, r[key]);
      if (!abs)
        out.push(
          issue(
            'path-escapes',
            `${at}/${key}`,
            `"${r[key]}" is outside the project root`,
            'Use a path inside it.',
          ),
        );
      else if (!fs.existsSync(abs))
        out.push(
          issue(
            'file-not-found',
            `${at}/${key}`,
            `"${r[key]}" does not exist`,
            key === 'target'
              ? 'Write the port file first, or fix the path.'
              : 'Fix the path of the original file.',
          ),
        );
    }
    const rules = r.rules ?? [];
    if (rules.length === 0 && !r.unverified)
      out.push(
        issue(
          'unverified-row',
          `${at}/rules`,
          `row ${r.source} -> ${r.target} names no rule`,
          'Add the id of the rule you followed, or set "unverified": true (counted on the board).',
        ),
      );
    if (r.unverified)
      out.push(
        issue(
          'unverified',
          at,
          `row ${r.source} -> ${r.target} is unverified`,
          'Back it with a rule id.',
          'warning',
        ),
      );
    for (const [j, id] of rules.entries())
      if (ctx.ruleExists && !ctx.ruleExists(id))
        out.push(
          issue(
            'unknown-rule',
            `${at}/rules/${j}`,
            `rule "${id}" does not exist`,
            'Check the id with `rwa rules show`.',
          ),
        );
    if (u && ctx.plan && !matchesAny(r.target, [...unitGlobs(ctx.plan, u), ...sharedGlobs(ctx.plan)]))
      out.push(
        issue(
          'target-outside-unit',
          `${at}/target`,
          `"${r.target}" is not under the port_paths of "${r.unit}" or the shared paths`,
          'Move the file, or fix port_paths in plan.json (the plan can be wrong).',
          'warning',
        ),
      );
  }
  return out;
}
