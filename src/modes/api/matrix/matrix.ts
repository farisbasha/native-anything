import { info } from '../../../core/util/log.js';
import type { Finding, Severity } from '../findings.js';
import type { RunHooks } from '../replay/run.js';
import type { ApiConfig, CorpusRequest, RoleConfig, RunResult } from '../types.js';

export type Access = 'allowed' | 'denied' | 'rejected' | 'error' | 'none';

/** What a status code means for access: 2xx/3xx allowed, 401/403 denied, other 4xx rejected (not found, invalid), 5xx error. */
export function accessOf(status: number): Access {
  if (status === 0) return 'none';
  if (status >= 500) return 'error';
  if (status === 401 || status === 403) return 'denied';
  if (status >= 400) return 'rejected';
  return 'allowed';
}

export interface Cell {
  status: number;
  access: Access;
}

/** One endpoint (method + path template) under every role, as seen on one side. */
export interface MatrixRow {
  endpoint: string;
  /** The corpus request that defines the endpoint. */
  step: string;
  cells: Record<string, Cell>;
}

export interface MatrixData {
  roles: string[];
  rows: MatrixRow[];
  /** Roles whose setup requests failed (they were skipped). */
  setupFailed: string[];
}

const WRITE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const isWrite = (m: string) => WRITE.has(m);

export const ANON = 'anon';
export const AS_WRITTEN = 'as-written';
const key = (r: CorpusRequest) => `${r.method} ${r.path.split('?')[0]}`;

/**
 * Hooks that, before the first request of every endpoint, send the same request as each role (and
 * anonymously) and record who is allowed in. Stores the table in `result.extras.matrix`.
 * Limits: a role that is allowed to delete or change something changes state for the requests after it.
 */
export function matrixHooks(
  cfg: ApiConfig,
): Pick<RunHooks, 'afterReset' | 'beforeStep' | 'afterStep' | 'afterRun' | 'finish'> {
  type State = MatrixData & {
    seen: Set<string>;
    pending?: MatrixRow;
    /** Write endpoints left for the isolated trials. */
    isolated: { row: MatrixRow; req: CorpusRequest; index: number }[];
  };
  const state = new WeakMap<object, State>();
  const get = (vars: object) => {
    let s = state.get(vars);
    if (!s) {
      s = {
        roles: [ANON, ...cfg.roles.map((r) => r.name)],
        rows: [],
        setupFailed: [],
        seen: new Set(),
        isolated: [],
      };
      state.set(vars, s);
    }
    return s;
  };
  return {
    async afterReset(ctx) {
      const s = get(ctx.vars);
      for (const role of cfg.roles) await setupRole(ctx, role, s);
    },
    async beforeStep(ctx, req) {
      if (!cfg.matrix.enabled || !cfg.matrix.methods.includes(req.method)) return;
      const s = get(ctx.vars);
      const k = key(req);
      if (s.seen.has(k)) return;
      s.seen.add(k);
      const row: MatrixRow = { endpoint: k, step: req.id, cells: {} };
      if (cfg.matrix.isolatedWrites && isWrite(req.method)) {
        // tried later, one reset per role; only the corpus's own request is judged here
        s.isolated.push({ row, req, index: ctx.main.indexOf(req) });
        s.rows.push(row);
        s.pending = row;
        return;
      }
      for (const role of s.roles) {
        if (s.setupFailed.includes(role)) continue;
        const headers = roleHeaders(cfg, req, role);
        const ex = await ctx.exec(roleRequest(cfg, req, role, headers), { capture: false });
        if (ex.unresolved.length === 0) row.cells[role] = { status: ex.status, access: accessOf(ex.status) };
      }
      s.rows.push(row);
      s.pending = row;
    },
    async afterStep(ctx, ex) {
      const s = get(ctx.vars);
      if (s.pending && s.pending.step === ex.id) {
        if (ex.unresolved.length === 0)
          s.pending.cells[AS_WRITTEN] = { status: ex.status, access: accessOf(ex.status) };
        s.pending = undefined;
      }
    },
    async afterRun(ctx, result) {
      const s = get(ctx.vars);
      result.extras.matrix = {
        roles: s.roles,
        rows: s.rows,
        setupFailed: s.setupFailed,
      } satisfies MatrixData;
    },
    async finish(ctx) {
      const s = get(ctx.vars);
      const trials =
        s.isolated.filter((i) => i.index >= 0).length *
        s.roles.filter((r) => !s.setupFailed.includes(r)).length;
      if (trials) info(`${ctx.label}: ${trials} isolated write trials (one reset each)`);
      for (const { row, req, index } of s.isolated) {
        if (index < 0) continue;
        for (const role of s.roles) {
          if (s.setupFailed.includes(role)) continue;
          await ctx.restart();
          const cfgRole = cfg.roles.find((r) => r.name === role);
          if (cfgRole) await setupRole(ctx, cfgRole, s);
          // the state the corpus had when it reached this request
          for (const earlier of ctx.main.slice(0, index)) await ctx.exec(earlier, { capture: true });
          const ex = await ctx.exec(roleRequest(cfg, req, role, roleHeaders(cfg, req, role)), {
            capture: false,
          });
          if (ex.unresolved.length === 0)
            row.cells[role] = { status: ex.status, access: accessOf(ex.status) };
        }
      }
    },
  };

  async function setupRole(
    ctx: Parameters<NonNullable<RunHooks['afterReset']>>[0],
    role: RoleConfig,
    s: State,
  ) {
    for (const [i, setup] of (role.setup ?? []).entries()) {
      const ex = await ctx.exec({
        id: `matrix-setup/${role.name}/${i + 1}`,
        area: 'matrix',
        name: setup.id ?? `${role.name} setup ${i + 1}`,
        source: 'config',
        method: setup.method.toUpperCase(),
        path: setup.path,
        headers: setup.headers ?? {},
        body: setup.body ?? (setup.json !== undefined ? JSON.stringify(setup.json) : undefined),
        contentType: setup.contentType,
        ...(setup.form ? { form: setup.form } : {}),
        ...(setup.sides ? { sides: setup.sides } : {}),
        captures: setup.captures ?? [],
      });
      if (ex.status === 0 || ex.status >= 400) {
        if (!s.setupFailed.includes(role.name)) s.setupFailed.push(role.name);
      }
    }
  }
}

/** The request as `role` sends it; a per-side header override loses its credentials too and gets the role's. */
function roleRequest(
  cfg: ApiConfig,
  req: CorpusRequest,
  role: string,
  headers: Record<string, string>,
): CorpusRequest {
  const sides = req.sides
    ? Object.fromEntries(
        Object.entries(req.sides).map(([k, o]) => [
          k,
          o.headers ? { ...o, headers: roleHeaders(cfg, { ...req, headers: o.headers }, role) } : o,
        ]),
      )
    : undefined;
  return { ...req, id: `matrix/${role}/${req.id}`, headers, captures: [], ...(sides ? { sides } : {}) };
}

/** The request's own headers, minus credentials, plus the role's. */
function roleHeaders(cfg: ApiConfig, req: CorpusRequest, role: string): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [h, v] of Object.entries(req.headers))
    if (!cfg.matrix.authHeaders.includes(h.toLowerCase())) headers[h] = v;
  if (role !== ANON) Object.assign(headers, cfg.roles.find((r) => r.name === role)?.headers ?? {});
  return headers;
}

export const matrixOf = (r: RunResult): MatrixData | undefined => r.extras.matrix as MatrixData | undefined;

export interface MatrixComparison {
  findings: Finding[];
  roles: string[];
  rows: { endpoint: string; step: string; cells: Record<string, { old?: Cell; new?: Cell }> }[];
}

function judge(o: Access, n: Access): { severity: Severity; category: string } | undefined {
  if (o === n) return undefined;
  if (n === 'error') return { severity: 'high', category: 'error' };
  if (n === 'allowed' && o === 'denied') return { severity: 'high', category: 'door-opened' };
  if (n === 'allowed') return { severity: 'medium', category: 'now-allowed' };
  if (o === 'allowed' && n === 'denied') return { severity: 'medium', category: 'door-closed' };
  if (o === 'allowed') return { severity: 'medium', category: 'now-rejected' };
  return { severity: 'low', category: 'access-class' };
}

/** Did the rewrite open (or close) a door? Compares allowed/denied per endpoint and role between OLD and NEW. */
export function compareMatrix(
  cfg: ApiConfig,
  o: MatrixData | undefined,
  n: MatrixData | undefined,
  noise: (MatrixData | undefined)[] = [],
): MatrixComparison {
  const findings: Finding[] = [];
  const rows: MatrixComparison['rows'] = [];
  if (!o || !n) return { findings, roles: [], rows };
  const nm = new Map(n.rows.map((r) => [r.endpoint, r]));
  const roles = [...o.roles, AS_WRITTEN];
  const on = cfg.old.name;
  const nn = cfg.new.name;
  for (const r of o.rows) {
    const other = nm.get(r.endpoint);
    if (!other) continue;
    const cells: MatrixComparison['rows'][number]['cells'] = {};
    for (const role of roles) {
      const a = r.cells[role];
      const b = other.cells[role];
      if (!a && !b) continue;
      cells[role] = { old: a, new: b };
      if (!a || !b) continue;
      const j = judge(a.access, b.access);
      if (!j) continue;
      const who =
        role === AS_WRITTEN
          ? 'with the credentials the corpus uses'
          : role === ANON
            ? 'anonymously'
            : `as ${role}`;
      findings.push({
        id: `permission:${r.endpoint}:${role}`,
        area: 'permission',
        step: r.step,
        category: j.category,
        severity: j.severity,
        summary: `${r.endpoint} ${who}: ${on} ${a.access} (${a.status}), ${nn} ${b.access} (${b.status})${j.category === 'door-opened' ? ' - NEW OPENED A DOOR' : ''}`,
        fixHint:
          j.category === 'door-opened'
            ? `${nn} lets ${role === AS_WRITTEN ? 'this caller' : role === ANON ? 'anonymous callers' : `role ${role}`} call ${r.endpoint} (${b.status}); ${on} refuses with ${a.status}. Add the same authentication/authorization check to this route in ${nn}.`
            : `${r.endpoint} ${who} returns ${b.status} (${b.access}) on ${nn} and ${a.status} (${a.access}) on ${on}; make the access rule match ${on}.`,
        evidence: { old: a, new: b },
      });
    }
    rows.push({ endpoint: r.endpoint, step: r.step, cells });
  }
  const noiseIds = new Set<string>();
  for (const nz of noise) for (const f of compareMatrix(cfg, o, nz).findings) noiseIds.add(f.id);
  for (const f of findings) if (noiseIds.has(f.id)) f.noise = true;
  return { findings, roles, rows };
}
