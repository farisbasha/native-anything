/**
 * Scores a discovery an agent wrote against labelled truth, with no model involved: which stacks it found, their
 * framework and kind, the run command, the auth kind, and its routes (precision and recall over `METHOD /path`, with
 * every parameter name ignored). The validator's errors are counted too: a `quote-not-found` is an invented fact.
 * Used by scripts/discover-eval.mjs and reusable as a scorer by `rwa eval` (task set evals/discover/).
 */
import type { Issue } from '../harness/issues.js';
import type { DiscoveryDoc } from './validate.js';

/** Labelled truth for one repository: what a careful engineer finds, written by hand from the repo's files. */
export interface DiscoverTruth {
  schema: 'rewrite-anything/discover-truth@0';
  stacks: {
    dir: string;
    frameworkId: string;
    kind: string;
    /** Accepted run commands (any one matches, compared without extra spaces). */
    run?: string[];
    /** Accepted auth kinds (any one matches): a JWT sent as `Token <jwt>` is fairly `jwt-bearer` or `token`. */
    auth?: string | string[];
    /** `METHOD /path/{p}`; parameter names do not matter. */
    routes?: string[];
    /** True when the routes list is complete (recall is only scored then). */
    routesComplete?: boolean;
  }[];
}

export interface StackScore {
  dir: string;
  found: boolean;
  frameworkId?: boolean;
  kind?: boolean;
  run?: boolean;
  auth?: boolean;
  routes?: { truth: number; got: number; matched: number; precision: number; recall?: number };
}

export interface DiscoverScore {
  stacks: { truth: number; got: number; matched: number; precision: number; recall: number };
  perStack: StackScore[];
  /** Share of checked fields (framework, kind, run, auth) that are right, over found stacks. */
  fieldAccuracy: number;
  routes: { precision: number; recall?: number };
  /** `rwa validate` errors in the agent's file, by code. */
  errors: Record<string, number>;
  /** Claims whose quote is not in the cited file. */
  inventedQuotes: number;
  valid: boolean;
}

const routeKey = (r: string) =>
  r
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\{[^}]*\}/g, '{}')
    .replace(/(.)\/$/, '$1')
    .toUpperCase();
const cmd = (s: string) => s.trim().replace(/\s+/g, ' ');
const ratio = (a: number, b: number) => (b === 0 ? 1 : Math.round((a / b) * 1000) / 1000);
const dirKey = (d: string) => d.replace(/^\.\//, '').replace(/\/+$/, '') || '.';

export function scoreDiscovery(
  got: DiscoveryDoc | undefined,
  truth: DiscoverTruth,
  issues: Issue[] = [],
): DiscoverScore {
  const gotStacks = got?.stacks ?? [];
  const perStack: StackScore[] = [];
  let fields = 0;
  let right = 0;
  let rTruth = 0;
  let rGot = 0;
  let rMatched = 0;
  let recallScored = false;
  for (const t of truth.stacks) {
    const g = gotStacks.find((s) => dirKey(s.dir) === dirKey(t.dir));
    if (!g) {
      perStack.push({ dir: t.dir, found: false });
      continue;
    }
    const s: StackScore = { dir: t.dir, found: true };
    const check = (k: 'frameworkId' | 'kind' | 'run' | 'auth', ok: boolean) => {
      s[k] = ok;
      fields++;
      if (ok) right++;
    };
    check('frameworkId', g.frameworkId === t.frameworkId);
    check('kind', g.kind === t.kind);
    if (t.run) check('run', !!g.run && t.run.map(cmd).includes(cmd(g.run.command)));
    if (t.auth) check('auth', ([] as string[]).concat(t.auth).includes(g.auth?.kind ?? 'none'));
    if (t.routes) {
      const want = new Set(t.routes.map(routeKey));
      const have = new Set((g.surface?.routes ?? []).map((r) => routeKey(`${r.method} ${r.path}`)));
      const matched = [...have].filter((k) => want.has(k)).length;
      s.routes = {
        truth: want.size,
        got: have.size,
        matched,
        precision: ratio(matched, have.size),
        ...(t.routesComplete ? { recall: ratio(matched, want.size) } : {}),
      };
      rGot += have.size;
      rMatched += matched;
      if (t.routesComplete) {
        rTruth += want.size;
        recallScored = true;
      }
    }
    perStack.push(s);
  }
  const matchedStacks = perStack.filter((s) => s.found).length;
  const errors: Record<string, number> = {};
  for (const i of issues) if (i.severity === 'error') errors[i.code] = (errors[i.code] ?? 0) + 1;
  const recallMatched = perStack
    .filter((s, i) => s.routes && truth.stacks[i].routesComplete)
    .reduce((n, s) => n + (s.routes?.matched ?? 0), 0);
  return {
    stacks: {
      truth: truth.stacks.length,
      got: gotStacks.length,
      matched: matchedStacks,
      precision: ratio(
        gotStacks.filter((g) => truth.stacks.some((t) => dirKey(t.dir) === dirKey(g.dir))).length,
        gotStacks.length,
      ),
      recall: ratio(matchedStacks, truth.stacks.length),
    },
    perStack,
    fieldAccuracy: ratio(right, fields),
    routes: {
      precision: ratio(rMatched, rGot),
      ...(recallScored ? { recall: ratio(recallMatched, rTruth) } : {}),
    },
    errors,
    inventedQuotes: errors['quote-not-found'] ?? 0,
    valid: Object.keys(errors).length === 0,
  };
}

/** A discovery that fails `rwa validate` is capped here: the harness would not accept it (gate G1), so it cannot be more than half right. */
export const INVALID_CAP = 50;

/**
 * The 0-100 row score of the discover eval: the mean of stack recall, stack precision, field accuracy, route precision
 * and (where the truth is complete) route recall, times 100; 0 when no file was written; at most INVALID_CAP when the
 * file fails `rwa validate` (an error of any code: schema, quote-not-found, secret-value, var-undefined...).
 * `raw` is the mean without the cap.
 */
export function rowScore(s: DiscoverScore, wrote: boolean): { score: number; raw: number; capped: boolean } {
  const parts = [s.stacks.recall, s.stacks.precision, s.fieldAccuracy, s.routes.precision];
  if (s.routes.recall !== undefined) parts.push(s.routes.recall);
  const raw = Math.round((100 * parts.reduce((a, b) => a + b, 0)) / parts.length);
  if (!wrote) return { score: 0, raw: 0, capped: false };
  const capped = !s.valid && raw > INVALID_CAP;
  return { score: capped ? INVALID_CAP : raw, raw, capped };
}
