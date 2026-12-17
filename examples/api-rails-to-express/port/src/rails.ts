/** The few Rails behaviours every endpoint leans on: error classes, type casts, JSON time, fragment cache. */

export class ParameterMissing extends Error {} // ActionController::ParameterMissing (400 ParameterInvalid)
export class AccessDenied extends Error {} // Api::V3::ApplicationController::AccessDenied (403)
export class RecordNotFound extends Error {} // ActiveRecord::RecordNotFound (404 ResourceNotFound)
export class RecordInvalid extends Error {} // ActiveRecord::RecordInvalid (400 RecordInvalid)
export class BadRequest extends Error {} // ActionDispatch::Http::Parameters::ParseError, ActionController::BadRequest (400 page)
export class ServerError extends Error {} // an exception the original does not handle (500 page)

/** ActionController::ParameterMissing message for `name` (Rails 8.0). */
export const parameterMissing = (name: string) => new ParameterMissing(`param is missing or the value is empty or invalid: ${name}`);

/** Ruby's `Object#inspect` for the JSON values a request can carry (used when a String column receives an Array or a Hash). */
export function rubyInspect(v: unknown): string {
  if (v === null || v === undefined) return 'nil';
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(v);
  if (typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return `[${v.map(rubyInspect).join(', ')}]`;
  return `{${Object.entries(v as Record<string, unknown>)
    .map(([k, x]) => `${JSON.stringify(k)} => ${rubyInspect(x)}`)
    .join(', ')}}`;
}

/** ActiveModel::Type::String#cast: what an assignment to a string/text column stores. */
export function castString(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'string') return v;
  if (v === true) return 't';
  if (v === false) return 'f';
  if (typeof v === 'number') return String(v);
  return rubyInspect(v);
}

/** ActiveModel::Type::Integer#cast (`"abc"` is 0, a blank string is nil, an Array or Hash is nil). */
export function castInt(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  if (v === true) return 1;
  if (v === false) return 0;
  if (typeof v === 'number') return Math.trunc(v);
  if (typeof v === 'string') {
    if (v.trim() === '') return null; // a blank string has no value to cast
    const m = /^\s*([+-]?\d+)/.exec(v);
    return m ? Number(m[1]) : 0;
  }
  return null;
}

/** Ruby `String#to_i` / `Object#to_i` as the controllers use it (`params[name].to_i`). */
export function toI(v: unknown): number {
  if (typeof v === 'number') return Math.trunc(v);
  if (typeof v === 'string') {
    const m = /^\s*([+-]?\d[\d_]*)/.exec(v);
    return m ? Number(m[1].replace(/_/g, '')) : 0;
  }
  if (v === true || v === false || v === null || v === undefined) return 0;
  throw new ServerError('undefined method to_i'); // Array and Hash have no to_i: NoMethodError, a 500
}

/** ActiveSupport JSON time: UTC, three fractional digits (truncated, not rounded), `Z`. Input is a `timestamp` text. */
export function jsonTime(t: string | null | undefined): string | null {
  if (t === null || t === undefined) return null;
  const m = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)(?:\.(\d+))?/.exec(t);
  if (!m) return t;
  const ms = ((m[3] ?? '') + '000').slice(0, 3);
  return `${m[1]}T${m[2]}.${ms}Z`;
}

/** The cache version of a record (`updated_at.utc.to_fs(:usec)`): digits only, microseconds. */
export function cacheVersion(updatedAt: string | null | undefined): string {
  if (!updatedAt) return '';
  const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)(?:\.(\d+))?/.exec(updatedAt);
  if (!m) return updatedAt;
  return `${m[1]}${m[2]}${m[3]}${m[4]}${m[5]}${m[6]}${((m[7] ?? '') + '000000').slice(0, 6)}`;
}

/**
 * `json.cache! [name, record, ...]`: one entry per (name, record id, flags); it is used again while the record's
 * `updated_at` is unchanged, even when a counter cache column changed without touching it. That staleness is the
 * original's behaviour, so it is kept. The original keeps the entries in Redis; the port keeps them in memory
 * (a restart empties them, as `rig.sh reset` empties Redis).
 */
const fragments = new Map<string, { version: string; value: unknown }>();
export function cacheFragment<T>(name: string, id: number, flags: string, updatedAt: string | null, build: () => Promise<T>): Promise<T> | T {
  const key = `${name}/${id}/${flags}`;
  const version = cacheVersion(updatedAt);
  const hit = fragments.get(key);
  if (hit && hit.version === version) return structuredClone(hit.value) as T;
  return build().then((value) => {
    fragments.set(key, { version, value: structuredClone(value) });
    return value;
  });
}
export function clearFragments(): void {
  fragments.clear();
}

/** ActiveRecord `find(id)` casting of a route or query value; null when nothing can match (a 404). */
export function findId(v: unknown): number | null {
  const n = castInt(v);
  if (n === null || n === undefined || !Number.isFinite(n) || n > 2147483647 || n < -2147483648) return null;
  return n;
}

/** `.offset(x).limit(y)` with the casts Arel applies; a negative value is a database error (500). */
export function pageOf(offset: unknown, limit: unknown): { offset: number; limit: number | null } {
  const o = castInt(offset);
  const l = castInt(limit);
  if ((o !== null && o < 0) || (l !== null && l < 0)) throw new ServerError('negative OFFSET or LIMIT');
  if ((o !== null && o > 9007199254740991) || (l !== null && l > 9007199254740991)) throw new ServerError('out of range');
  return { offset: o ?? 0, limit: l };
}
