import type { BodyNormalise } from '../types.js';

/** Escaped glob (`*` within a segment, `**` across segments) against paths like `articles[].slug`. */
export function globToRegExp(pattern: string): RegExp {
  const p = pattern.replace(/^\$\.?/, '');
  const re = p
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\\\[\\\]/g, '\\[\\]')
    .replace(/\*\*/g, '\u0000')
    .replace(/\*/g, '[^.\\[\\]]*')
    .replace(/\u0000/g, '.*');
  return new RegExp(`^${re}$`);
}

const JWT = /^[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*$/;
const TS = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/;
/** An ISO-like timestamp in a shape the standard pattern does not accept (for example `...:40+00.000000Z`). */
const TS_ODD = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}[0-9.+\-:Zz]*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID_KEY = /^(id|_id|uuid)$|(_id|Id|ID)$/;
const TOKEN_KEY = /(^|_)(access|refresh|auth|session|csrf|api)?_?(token|jwt)$|(Token|Jwt|JWT)$/;
const TS_KEY = /(^|_)(at|time|date|timestamp)$|(At|Time|Date|Timestamp)$/;

/** Values captured during a run, longest first, so `slug-12` is replaced before `12`. */
export interface CapturedValues {
  /** value -> variable name */
  list: [string, string][];
}

export function capturedValues(map: Record<string, string>[]): CapturedValues {
  const seen = new Map<string, string>();
  for (const m of map)
    for (const [k, v] of Object.entries(m))
      if (v.length >= 3 && !seen.has(v) && !['runId', 'uid', 'host', 'baseUrl'].includes(k)) seen.set(v, k);
  return { list: [...seen.entries()].sort((a, b) => b[0].length - a[0].length) };
}

export function maskCaptured(s: string, c: CapturedValues): string {
  let out = s;
  for (const [v, name] of c.list) if (out.includes(v)) out = out.split(v).join(`<${name}>`);
  return out;
}

export interface NormaliseContext {
  opts: BodyNormalise;
  captured: CapturedValues;
}

const masks = (opts: BodyNormalise) => opts.mask.map(globToRegExp);
const ignores = (opts: BodyNormalise) => opts.ignore.map(globToRegExp);

/** Replaces volatile values by stable placeholders and applies ignore/sort rules. Pure; input is not changed. */
export function normaliseJson(value: unknown, ctx: NormaliseContext): unknown {
  const maskRes = masks(ctx.opts);
  const ignoreRes = ignores(ctx.opts);
  const sortRes = ctx.opts.sortArrays.map((s) => ({ re: globToRegExp(s.path), by: s.by }));
  const walk = (v: unknown, key: string, pat: string): unknown => {
    if (maskRes.some((r) => r.test(pat))) return '<masked>';
    if (Array.isArray(v)) {
      let items = v.map((x) => walk(x, key, `${pat}[]`));
      const rule = sortRes.find((s) => s.re.test(pat));
      if (rule) {
        const keyOf = (x: unknown) =>
          rule.by.length && x && typeof x === 'object'
            ? JSON.stringify(rule.by.map((b) => (x as Record<string, unknown>)[b]))
            : JSON.stringify(x);
        items = [...items].sort((a, b) => (keyOf(a) < keyOf(b) ? -1 : keyOf(a) > keyOf(b) ? 1 : 0));
      }
      return items;
    }
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(v).sort()) {
        const p = pat ? `${pat}.${k}` : k;
        if (ignoreRes.some((r) => r.test(p))) continue;
        out[k] = walk((v as Record<string, unknown>)[k], k, p);
      }
      return out;
    }
    if (typeof v === 'string') {
      if (ctx.opts.tokens && (JWT.test(v) || (TOKEN_KEY.test(key) && v.length >= 8))) return '<jwt>';
      if (ctx.opts.uuids && UUID.test(v)) return '<uuid>';
      if (ctx.opts.timestamps && TS.test(v) && v.length >= 10) return '<ts>';
      // masked, but the shape stays visible: a client that parses the old format breaks on a different one
      if (ctx.opts.timestamps && TS_ODD.test(v)) return `<ts:${v.replace(/\d/g, '9')}>`;
      if (ctx.opts.ids && ID_KEY.test(key)) return '<id>';
      return ctx.opts.captured ? maskCaptured(v, ctx.captured) : v;
    }
    if (typeof v === 'number') {
      if (ctx.opts.ids && ID_KEY.test(key)) return '<id>';
      if (ctx.opts.timestamps && TS_KEY.test(key) && v > 1e9) return '<ts>';
    }
    return v;
  };
  return walk(value, '', '');
}

/** Same placeholders for plain text bodies and header values. */
export function normaliseText(s: string, ctx: NormaliseContext): string {
  let out = s;
  if (ctx.opts.tokens) out = out.replace(/[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g, '<jwt>');
  if (ctx.opts.uuids)
    out = out.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<uuid>');
  if (ctx.opts.timestamps)
    out = out.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:?\d{2})?/g, '<ts>');
  return ctx.opts.captured ? maskCaptured(out, ctx.captured) : out;
}
