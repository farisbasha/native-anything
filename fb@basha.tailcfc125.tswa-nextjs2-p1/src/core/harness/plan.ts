import fs from 'node:fs';
import path from 'node:path';

import { type Issue, issue } from './issues.js';
import { FILES, HARNESS_DIR, insideRoot, readJson } from './layout.js';
import { routeKey, routeShape, surfaceKeys } from './routes.js';

export type Mode = 'app' | 'api' | 'web';
export type UnitKind = 'screen' | 'web-state' | 'endpoint-group' | 'flow';

export interface PlanUnit {
  id: string;
  kind: UnitKind;
  title?: string;
  covers: string[];
  areas?: string[];
  depends_on?: string[];
  proof: { items?: string[]; screens?: string[]; states?: string[] };
  port_paths: string[];
}

export interface Plan {
  schema: 'rewrite-anything/plan@0';
  mode: Mode;
  pack?: string;
  config?: string;
  original?: { dirs: string[] };
  port: { dir: string };
  targets?: { original?: string; port?: string };
  units: PlanUnit[];
  shared_paths?: string[];
  out_of_scope?: { what: string; reason: string; routes?: string[] }[];
  intended_differences?: { id: string; what: string; reason: string; items?: string[] }[];
}

export const DEFAULT_CONFIG: Record<Mode, string> = {
  app: 'rewrite-anything.config.json',
  api: 'rewrite-anything.api.json',
  web: 'rewrite-anything.flow.json',
};

/** Words `rwa prove` uses as subcommands or flags, never unit ids. */
export const RESERVED_UNIT_IDS = ['api', 'web', 'all', 'flows', 'app'];

/** discovery.json next to the plan, else in `<root>/.rewrite-anything/`. */
export function findDiscovery(planFile: string, root: string): string | undefined {
  for (const f of [
    path.join(path.dirname(path.resolve(planFile)), FILES.discovery),
    path.join(root, HARNESS_DIR, FILES.discovery),
  ])
    if (fs.existsSync(f)) return f;
  return undefined;
}

/** Cross-field checks of plan@0 (the schema already passed): ids, dependencies, folders, coverage (gate G4). */
export function checkPlan(plan: Plan, root: string, discovery: unknown | undefined): Issue[] {
  const out: Issue[] = [];
  const ids = new Map<string, number>();
  for (const [i, u] of plan.units.entries()) {
    if (RESERVED_UNIT_IDS.includes(u.id))
      out.push(
        issue(
          'reserved-unit-id',
          `/units/${i}/id`,
          `"${u.id}" is a word rwa prove reserves`,
          `Rename the unit (reserved: ${RESERVED_UNIT_IDS.join(', ')}).`,
        ),
      );
    if (ids.has(u.id))
      out.push(
        issue(
          'duplicate-unit',
          `/units/${i}/id`,
          `unit id "${u.id}" is used twice (also /units/${ids.get(u.id)})`,
          'Give every unit its own id.',
        ),
      );
    else ids.set(u.id, i);
  }
  for (const [i, u] of plan.units.entries())
    for (const [j, d] of (u.depends_on ?? []).entries()) {
      if (!ids.has(d))
        out.push(
          issue(
            'unknown-dependency',
            `/units/${i}/depends_on/${j}`,
            `unit "${u.id}" depends on "${d}", which is not a unit`,
            `Use one of: ${[...ids.keys()].join(', ')}.`,
          ),
        );
      else if ((ids.get(d) as number) >= i)
        out.push(
          issue(
            'dependency-order',
            `/units/${i}/depends_on/${j}`,
            `unit "${u.id}" depends on "${d}", which comes later in the plan`,
            `Move "${d}" before "${u.id}" (units are worked on in plan order).`,
          ),
        );
    }
  const diffIds = new Set<string>();
  for (const [i, d] of (plan.intended_differences ?? []).entries()) {
    if (diffIds.has(d.id))
      out.push(
        issue(
          'duplicate-difference',
          `/intended_differences/${i}/id`,
          `"${d.id}" is used twice`,
          'Rename one.',
        ),
      );
    diffIds.add(d.id);
  }
  for (const [i, d] of (plan.original?.dirs ?? []).entries()) {
    const abs = insideRoot(root, d);
    if (!abs)
      out.push(
        issue(
          'path-escapes',
          `/original/dirs/${i}`,
          `"${d}" is outside the project root`,
          'Use a path inside it.',
        ),
      );
    else if (!fs.existsSync(abs))
      out.push(
        issue('file-not-found', `/original/dirs/${i}`, `"${d}" does not exist`, 'Fix the folder name.'),
      );
  }
  if (!insideRoot(root, plan.port.dir))
    out.push(
      issue(
        'path-escapes',
        '/port/dir',
        `"${plan.port.dir}" is outside the project root`,
        'Use a path inside it.',
      ),
    );
  out.push(...coverage(plan, discovery));
  return out;
}

/** Gate G4: every discovered route or screen is covered by a unit or listed in out_of_scope with its key. */
export function coverage(plan: Plan, discovery: unknown | undefined): Issue[] {
  if (discovery === undefined)
    return [
      issue(
        'no-discovery',
        '',
        'no discovery.json found, so coverage (gate G4) was not checked',
        'Put the plan in .rewrite-anything/ next to discovery.json, or pass --dir <project root>.',
        'warning',
      ),
    ];
  const surface = surfaceKeys(discovery);
  const shapes = new Map(surface.map((k) => [routeShape(k), k]));
  const covered = new Set<string>();
  const out: Issue[] = [];
  for (const [i, u] of plan.units.entries())
    for (const [j, c] of u.covers.entries()) {
      const k = shapes.get(routeShape(c));
      if (k) covered.add(k);
      else
        out.push(
          issue(
            'unknown-route',
            `/units/${i}/covers/${j}`,
            `"${c}" is not in discovery.json`,
            'Check the spelling against discovery.json, or add the route there with its evidence.',
            'warning',
          ),
        );
    }
  for (const [i, o] of (plan.out_of_scope ?? []).entries())
    for (const r of o.routes ?? []) {
      const k = shapes.get(routeShape(r));
      if (k) covered.add(k);
      else
        out.push(
          issue(
            'unknown-route',
            `/out_of_scope/${i}/routes`,
            `"${r}" is not in discovery.json`,
            'Use the route key as discovery.json lists it.',
            'warning',
          ),
        );
    }
  for (const k of surface)
    if (!covered.has(k))
      out.push(
        issue(
          'uncovered-route',
          '/units',
          `${k} is in discovery.json but in no unit and not out of scope`,
          `Add "${routeKey(k)}" to a unit's covers, or to out_of_scope[].routes with a reason.`,
        ),
      );
  return out;
}

/** A plan glob (relative to the port folder) as a glob relative to the root. */
export const inPort = (plan: Plan, glob: string): string =>
  plan.port.dir === '.' ? glob : `${plan.port.dir.replace(/\/+$/, '')}/${glob}`;

/** Root-relative globs of a unit's own files, and of the shared files. */
export const unitGlobs = (plan: Plan, u: PlanUnit): string[] => u.port_paths.map((g) => inPort(plan, g));
export const sharedGlobs = (plan: Plan): string[] => (plan.shared_paths ?? []).map((g) => inPort(plan, g));

export function loadPlan(root: string): Plan | undefined {
  const f = path.join(root, HARNESS_DIR, FILES.plan);
  return fs.existsSync(f) ? (readJson(f) as Plan) : undefined;
}
