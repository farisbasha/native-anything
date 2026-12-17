import fs from 'node:fs';
import path from 'node:path';
import { BEHAVIOUR_HEADERS } from './compare/headers.js';
import { commandSpec, isObj, type Obj, P, requestInput } from './config-reader.js';
import { IMPORTERS } from './corpus/registry.js';
import { DB_ADAPTERS } from './db/registry.js';
import './normalisers/builtin.js';
import { NORMALISERS } from './normalisers/registry.js';
import { SINK_TYPES } from './sinks/registry.js';
import type {
  ApiConfig,
  BodyNormalise,
  CorpusSource,
  DbConfig,
  DbSideConfig,
  LogicalTable,
  MatrixConfig,
  NormaliseConfig,
  RoleConfig,
  SideConfig,
  SinksConfig,
  Waiver,
} from './types.js';

export const API_CONFIG_FILE = 'rewrite-anything.api.json';
/** The main config file may carry the same object under an `api` key. */
export const MAIN_CONFIG_FILE = 'rewrite-anything.config.json';

/**
 * Response headers compared on every response: `content-type` and the behaviour headers (compare/headers.ts). A
 * config's `normalise.headers` adds names to this list; it cannot take one away (judge-changes policy: stricter only).
 */
export const DEFAULT_HEADERS = ['content-type', ...BEHAVIOUR_HEADERS.map((h) => h.name)];

/** The list compared before the behaviour headers (and still compared as text, see NormaliseConfig.rawHeaders). */
export const TEXT_HEADERS = ['content-type', 'www-authenticate', 'allow', 'location'];
export const DEFAULT_AUTO_CAPTURE = ['id', 'slug', 'uuid', 'token', 'accessToken', 'access_token'];

export const DEFAULT_BODY_NORMALISE: BodyNormalise = {
  ids: true,
  timestamps: true,
  tokens: true,
  uuids: true,
  captured: true,
  mask: [],
  ignore: [],
  sortArrays: [],
  floatTolerance: 1e-9,
  nullEqualsMissing: false,
  allowExtraFields: false,
};

export class ApiConfigError extends Error {
  constructor(public problems: string[]) {
    super(`invalid API config:\n  - ${problems.join('\n  - ')}`);
  }
}

/** Replaces `${NAME}` with process.env.NAME in every string (so secrets stay out of the file). */
export function expandEnv<T>(v: T, env: NodeJS.ProcessEnv = process.env, missing: string[] = []): T {
  if (typeof v === 'string') {
    return v.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)(?::-([^}]*))?\}/g, (_m, n: string, d?: string) => {
      const val = env[n];
      if (val !== undefined) return val;
      if (d !== undefined) return d;
      missing.push(n);
      return '';
    }) as T;
  }
  if (Array.isArray(v)) return v.map((x) => expandEnv(x, env, missing)) as T;
  if (isObj(v)) {
    const o: Obj = {};
    for (const [k, x] of Object.entries(v)) o[k] = expandEnv(x, env, missing);
    return o as T;
  }
  return v;
}

function side(p: P, o: Obj, k: 'old' | 'new'): SideConfig {
  const s = p.obj(o, k, '$', true) ?? {};
  const at = `$.${k}`;
  const baseUrl = p.str(s, 'baseUrl', at, true) ?? '';
  if (baseUrl && !/^https?:\/\//.test(baseUrl)) p.err(`${at}.baseUrl`, 'must start with http:// or https://');
  const ready = p.obj(s, 'ready', at);
  return {
    name: p.str(s, 'name', at) ?? k,
    baseUrl: baseUrl.replace(/\/+$/, ''),
    start: p.str(s, 'start', at),
    stop: p.str(s, 'stop', at),
    reset: p.str(s, 'reset', at),
    ready: ready
      ? { path: p.str(ready, 'path', `${at}.ready`), timeoutMs: p.num(ready, 'timeoutMs', `${at}.ready`, 1) }
      : undefined,
    env: p.rec(s, 'env', at),
  };
}

function corpus(p: P, o: Obj): CorpusSource[] {
  const v = o.corpus;
  if (!Array.isArray(v) || v.length === 0) {
    p.err('$.corpus', `needs at least one source (${IMPORTERS.ids().join(', ')})`);
    return [];
  }
  const out: CorpusSource[] = [];
  for (const [i, s] of v.entries()) {
    const at = `$.corpus[${i}]`;
    if (!isObj(s)) {
      p.err(at, 'must be an object');
      continue;
    }
    const imp = typeof s.kind === 'string' ? IMPORTERS.find(s.kind) : undefined;
    if (!imp) {
      p.err(`${at}.kind`, `must be one of: ${IMPORTERS.ids().join(', ')}`);
      continue;
    }
    const src = imp.parse(s, at, p);
    if (src) out.push(src);
  }
  return out;
}

function normaliseCommands(p: P, n: Obj): NormaliseConfig['commands'] {
  const v = n.commands;
  if (v === undefined) return undefined;
  if (!Array.isArray(v)) {
    p.err('$.normalise.commands', 'must be a list');
    return undefined;
  }
  const out: NonNullable<NormaliseConfig['commands']> = [];
  for (const [i, x] of v.entries()) {
    const at = `$.normalise.commands[${i}]`;
    if (!isObj(x)) {
      p.err(at, 'must be an object');
      continue;
    }
    const id = p.str(x, 'id', at, true);
    const spec = commandSpec(p, x, at);
    if (id && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id))
      p.err(`${at}.id`, 'may only use lower-case letters, digits and hyphens');
    if (id && out.some((o) => o.id === id)) p.err(`${at}.id`, `duplicate normaliser id "${id}"`);
    if (id && spec) out.push({ id, ...spec });
  }
  return out.length ? out : undefined;
}

/** Switches of the registered normalisers that are not one of the five original properties. */
function extraNormalisers(p: P, b: Obj, at: string): Record<string, boolean> | undefined {
  const own = new Set(Object.keys(DEFAULT_BODY_NORMALISE));
  const out: Record<string, boolean> = {};
  for (const n of NORMALISERS.list()) {
    if (own.has(n.id)) continue;
    const v = p.bool(b, n.id, at);
    if (v !== undefined) out[n.id] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

function normalise(p: P, o: Obj): NormaliseConfig {
  const n = p.obj(o, 'normalise', '$') ?? {};
  const b = p.obj(n, 'body', '$.normalise') ?? {};
  const at = '$.normalise.body';
  const sorts = Array.isArray(b.sortArrays) ? b.sortArrays : [];
  const d = DEFAULT_BODY_NORMALISE;
  const listed = [...new Set((p.strs(n, 'headers', '$.normalise') ?? []).map((h) => h.toLowerCase()))];
  return {
    headers: [...new Set([...DEFAULT_HEADERS, ...listed])],
    rawHeaders: listed.length ? listed : TEXT_HEADERS,
    statusClasses: p.bool(n, 'statusClasses', '$.normalise') ?? true,
    cookies: p.bool(n, 'cookies', '$.normalise') ?? true,
    commands: normaliseCommands(p, n),
    body: {
      ids: p.bool(b, 'ids', at) ?? d.ids,
      timestamps: p.bool(b, 'timestamps', at) ?? d.timestamps,
      tokens: p.bool(b, 'tokens', at) ?? d.tokens,
      uuids: p.bool(b, 'uuids', at) ?? d.uuids,
      captured: p.bool(b, 'captured', at) ?? d.captured,
      mask: p.strs(b, 'mask', at) ?? [],
      ignore: p.strs(b, 'ignore', at) ?? [],
      sortArrays: sorts.map((s, i) => {
        if (!isObj(s)) {
          p.err(`${at}.sortArrays[${i}]`, 'must be {path, by}');
          return { path: '', by: [] };
        }
        return {
          path: p.str(s, 'path', `${at}.sortArrays[${i}]`, true) ?? '',
          by: p.strs(s, 'by', `${at}.sortArrays[${i}]`) ?? [],
        };
      }),
      floatTolerance: p.num(b, 'floatTolerance', at) ?? d.floatTolerance,
      nullEqualsMissing: p.bool(b, 'nullEqualsMissing', at) ?? d.nullEqualsMissing,
      allowExtraFields: p.bool(b, 'allowExtraFields', at) ?? d.allowExtraFields,
      extra: extraNormalisers(p, b, at),
    },
  };
}

function dbSide(p: P, o: Obj, k: 'old' | 'new'): DbSideConfig {
  const at = `$.db.${k}`;
  const s = p.obj(o, k, '$.db', true) ?? {};
  const c = p.obj(s, 'connection', at, true) ?? {};
  const kind = c.kind;
  const adapter = typeof kind === 'string' ? DB_ADAPTERS.find(kind) : undefined;
  if (!adapter) p.err(`${at}.connection.kind`, `must be one of: ${DB_ADAPTERS.ids().join(', ')}`);
  else for (const f of adapter.required) p.str(c, f, `${at}.connection`, true);
  const tables = p.rec(s, 'tables', at) ?? {};
  if (Object.keys(tables).length === 0) p.err(`${at}.tables`, 'needs at least one logical table (name: SQL)');
  return {
    connection: {
      kind: typeof kind === 'string' ? kind : 'command',
      path: p.str(c, 'path', `${at}.connection`),
      args: p.str(c, 'args', `${at}.connection`),
      exec: p.str(c, 'exec', `${at}.connection`),
      command: p.str(c, 'command', `${at}.connection`),
      options: p.obj(c, 'options', `${at}.connection`),
      timeoutMs: p.num(c, 'timeoutMs', `${at}.connection`, 1),
    },
    tables,
    checks: p.rec(s, 'checks', at),
  };
}

function db(p: P, o: Obj): DbConfig | undefined {
  const d = p.obj(o, 'db', '$');
  if (!d) return undefined;
  const logical = p.obj(d, 'logical', '$.db', true) ?? {};
  const out: Record<string, LogicalTable> = {};
  for (const [name, t] of Object.entries(logical)) {
    const at = `$.db.logical.${name}`;
    if (!isObj(t)) {
      p.err(at, 'must be an object');
      continue;
    }
    const key = p.strs(t, 'key', at);
    if (!key || key.length === 0) p.err(`${at}.key`, 'needs at least one natural key column');
    const columns = p.obj(t, 'columns', at);
    out[name] = {
      key: key ?? [],
      ignore: p.strs(t, 'ignore', at),
      softDelete: p.str(t, 'softDelete', at),
      columns: columns as LogicalTable['columns'],
    };
  }
  const cfg: DbConfig = {
    logical: out,
    old: dbSide(p, d, 'old'),
    new: dbSide(p, d, 'new'),
    checks: p.obj(d, 'checks', '$.db') as DbConfig['checks'],
  };
  for (const k of ['old', 'new'] as const)
    for (const t of Object.keys(out))
      if (!(t in cfg[k].tables)) p.err(`$.db.${k}.tables`, `no SQL for logical table "${t}"`);
  return cfg;
}

function sinkCommands(p: P, s: Obj): NonNullable<SinksConfig['commands']> | undefined {
  const v = s.commands;
  if (v === undefined) return undefined;
  if (!Array.isArray(v)) {
    p.err('$.sinks.commands', 'must be a list');
    return undefined;
  }
  const out: NonNullable<SinksConfig['commands']> = [];
  for (const [i, x] of v.entries()) {
    const at = `$.sinks.commands[${i}]`;
    if (!isObj(x)) {
      p.err(at, 'must be an object');
      continue;
    }
    const id = p.str(x, 'id', at, true);
    const spec = commandSpec(p, x, at);
    if (id && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id))
      p.err(`${at}.id`, 'may only use lower-case letters, digits and hyphens');
    if (id && out.some((o) => o.id === id)) p.err(`${at}.id`, `duplicate sink id "${id}"`);
    if (id && spec) out.push({ id, host: p.str(x, 'host', at), ...spec });
  }
  return out;
}

function sinks(p: P, o: Obj): SinksConfig | undefined {
  const s = p.obj(o, 'sinks', '$');
  if (!s) return undefined;
  const one = (k: 'smtp' | 'http') => {
    const v = p.obj(s, k, '$.sinks');
    return v ? { host: p.str(v, 'host', `$.sinks.${k}`), port: p.num(v, 'port', `$.sinks.${k}`) } : undefined;
  };
  const extra: Record<string, Obj> = {};
  for (const [k, v] of Object.entries(s)) {
    if (k === 'smtp' || k === 'http' || k === 'settleMs' || !SINK_TYPES.has(k)) continue;
    if (isObj(v)) extra[k] = v;
    else p.err(`$.sinks.${k}`, 'must be an object');
  }
  const commands = sinkCommands(p, s);
  return {
    smtp: one('smtp'),
    http: one('http'),
    commands,
    extra: Object.keys(extra).length ? extra : undefined,
    settleMs: p.num(s, 'settleMs', '$.sinks') ?? 50,
  };
}

function roles(p: P, o: Obj): RoleConfig[] {
  const v = o.roles;
  if (v === undefined) return [];
  if (!Array.isArray(v)) {
    p.err('$.roles', 'must be a list');
    return [];
  }
  return v.map((r, i) => {
    const at = `$.roles[${i}]`;
    if (!isObj(r)) {
      p.err(at, 'must be an object');
      return { name: '', headers: {} };
    }
    const name = p.str(r, 'name', at, true) ?? '';
    if (name === 'anon') p.err(`${at}.name`, '"anon" is built in');
    const setup = Array.isArray(r.setup)
      ? r.setup.map((x, j) => requestInput(p, x, `${at}.setup[${j}]`)).filter((x) => !!x)
      : undefined;
    return { name, setup, headers: p.rec(r, 'headers', at) ?? {} };
  });
}

function waivers(p: P, o: Obj): Waiver[] {
  const v = o.waivers;
  if (v === undefined) return [];
  if (!Array.isArray(v)) {
    p.err('$.waivers', 'must be a list');
    return [];
  }
  const seen = new Set<string>();
  const out: Waiver[] = [];
  for (const [i, w] of v.entries()) {
    const at = `$.waivers[${i}]`;
    if (!isObj(w)) {
      p.err(at, 'must be an object');
      continue;
    }
    const id = p.str(w, 'id', at, true);
    const reason = p.str(w, 'reason', at, true);
    if (id && seen.has(id)) p.err(`${at}.id`, `duplicate waiver id "${id}"`);
    if (id) seen.add(id);
    if (id && reason)
      out.push({
        id,
        reason,
        area: p.str(w, 'area', at),
        step: p.str(w, 'step', at),
        category: p.str(w, 'category', at),
        match: p.str(w, 'match', at),
      });
  }
  return out;
}

/** Validates a raw config object and fills defaults. Throws ApiConfigError listing every problem. */
export function parseApiConfig(raw: unknown, root: string, env: NodeJS.ProcessEnv = process.env): ApiConfig {
  const p = new P();
  const missing: string[] = [];
  const o0 = expandEnv(raw, env, missing);
  if (missing.length) p.err('$', `environment variable(s) not set: ${[...new Set(missing)].join(', ')}`);
  if (!isObj(o0)) throw new ApiConfigError(['$: the config must be a JSON object']);
  const o = o0;
  const det = p.obj(o, 'determinism', '$') ?? {};
  const chain = p.obj(o, 'chain', '$') ?? {};
  const probes = p.obj(o, 'probes', '$') ?? {};
  const matrix = p.obj(o, 'matrix', '$') ?? {};
  const m: MatrixConfig = {
    enabled: p.bool(matrix, 'enabled', '$.matrix') ?? true,
    authHeaders: (p.strs(matrix, 'authHeaders', '$.matrix') ?? ['authorization', 'cookie', 'x-api-key']).map(
      (h) => h.toLowerCase(),
    ),
    methods: (p.strs(matrix, 'methods', '$.matrix') ?? ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).map((x) =>
      x.toUpperCase(),
    ),
    isolatedWrites: p.bool(matrix, 'isolatedWrites', '$.matrix') ?? false,
  };
  const cfg: ApiConfig = {
    title: p.str(o, 'title', '$') ?? 'API check',
    root,
    outDir: path.resolve(root, p.str(o, 'outDir', '$') ?? '.rewrite-anything/api'),
    old: side(p, o, 'old'),
    new: side(p, o, 'new'),
    corpus: corpus(p, o),
    headers: p.rec(o, 'headers', '$') ?? {},
    probes: {
      enabled: p.bool(probes, 'enabled', '$.probes') ?? true,
      kinds: p.strs(probes, 'kinds', '$.probes'),
      maxPerRequest: p.num(probes, 'maxPerRequest', '$.probes', 1) ?? 12,
    },
    chain: {
      autoCaptureKeys: p.strs(chain, 'autoCaptureKeys', '$.chain') ?? DEFAULT_AUTO_CAPTURE,
      vars: p.rec(chain, 'vars', '$.chain') ?? {},
      varsFile: p.str(chain, 'varsFile', '$.chain'),
    },
    determinism: {
      runId: p.str(det, 'runId', '$.determinism') ?? 'r1',
      clockHeader: p.str(det, 'clockHeader', '$.determinism'),
      clock: p.str(det, 'clock', '$.determinism'),
      env: p.rec(det, 'env', '$.determinism') ?? {},
    },
    normalise: normalise(p, o),
    db: db(p, o),
    sinks: sinks(p, o),
    roles: roles(p, o),
    matrix: m,
    waivers: waivers(p, o),
    noiseRuns: p.num(o, 'noiseRuns', '$') ?? 1,
    timeoutMs: p.num(o, 'timeoutMs', '$', 1) ?? 30_000,
  };
  if (cfg.determinism.clockHeader && !cfg.determinism.clock)
    p.err('$.determinism.clock', 'is required when clockHeader is set');
  if (cfg.old.baseUrl && cfg.old.baseUrl === cfg.new.baseUrl)
    p.err('$.new.baseUrl', 'must differ from old.baseUrl (the two sides run side by side)');
  if (p.problems.length) throw new ApiConfigError(p.problems);
  return cfg;
}

/** Finds `rewrite-anything.api.json` (or an `api` section in `rewrite-anything.config.json`) upwards from `start`. */
export function findApiConfig(start: string): { file: string; section?: 'api' } | undefined {
  let dir = path.resolve(start);
  for (;;) {
    const a = path.join(dir, API_CONFIG_FILE);
    if (fs.existsSync(a)) return { file: a };
    const m = path.join(dir, MAIN_CONFIG_FILE);
    if (fs.existsSync(m)) {
      try {
        if (isObj(JSON.parse(fs.readFileSync(m, 'utf8')).api)) return { file: m, section: 'api' };
      } catch {
        /* not JSON: ignore */
      }
    }
    const up = path.dirname(dir);
    if (up === dir) return undefined;
    dir = up;
  }
}

export function loadApiConfig(file?: string, cwd = process.cwd()): ApiConfig {
  let target: { file: string; section?: 'api' } | undefined;
  if (file) {
    const f = path.resolve(cwd, file);
    if (!fs.existsSync(f)) throw new Error(`config not found: ${f}`);
    let section: 'api' | undefined;
    try {
      const j = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (isObj(j) && isObj(j.api) && !j.old) section = 'api';
    } catch {
      /* reported below */
    }
    target = { file: f, section };
  } else target = findApiConfig(cwd);
  if (!target) throw new Error(`no ${API_CONFIG_FILE} (or "api" section in ${MAIN_CONFIG_FILE}) found`);
  let json: unknown;
  try {
    json = JSON.parse(fs.readFileSync(target.file, 'utf8'));
  } catch (e) {
    throw new Error(`${target.file} is not valid JSON: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (target.section) json = (json as Obj)[target.section];
  return parseApiConfig(json, path.dirname(target.file));
}
