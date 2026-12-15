import type { Request } from 'express';

/** What Spring answers when it stops a request: a status, optionally headers and a JSON body. */
export class HttpFail extends Error {
  constructor(
    readonly status: number,
    readonly body?: unknown,
    readonly headers: Record<string, string> = {},
  ) {
    super(`HTTP ${status}`);
  }
}

/** `sendError(status)`: the container renders Spring Boot's JSON error page (BasicErrorController). */
export const bootError = (status: number): HttpFail => new HttpFail(status, { __bootError: true });

export const BOOT_REASON: Record<number, string> = {
  400: 'Bad Request',
  403: 'Forbidden',
  404: 'Not Found',
  500: 'Internal Server Error',
};

export const unauthorized = (): HttpFail => new HttpFail(401);
export const badRequest = (): HttpFail => new HttpFail(400);

/** `{"errors":{"field":["message", ...]}}` with status 422 (ErrorResourceSerializer). */
export class FieldErrors {
  private readonly map = new Map<string, string[]>();
  add(field: string, message: string): void {
    const l = this.map.get(field) ?? [];
    l.push(message);
    this.map.set(field, l);
  }
  get empty(): boolean {
    return this.map.size === 0;
  }
  fail(): HttpFail {
    return new HttpFail(422, { errors: Object.fromEntries(this.map) });
  }
}

export type FieldType = 'string' | 'stringList';
export type Bean = Record<string, string | null | (string | null)[] | undefined>;

function mediaTypeOf(header: string | undefined): { type: string; subtype: string } | null | undefined {
  if (header === undefined) return undefined;
  const m = /^\s*([^/\s;,]+)\/([^/\s;,]+)\s*(;.*)?$/.exec(header);
  return m ? { type: m[1].toLowerCase(), subtype: m[2].toLowerCase() } : null;
}

const isJsonType = (mt: { type: string; subtype: string }): boolean =>
  mt.type === 'application' && (mt.subtype === 'json' || /^.+\+json$/.test(mt.subtype));

const NOT_ALLOWED = /[\p{Cc}\p{Cn}]/u;

/**
 * For a form POST, Spring's `ServletServerHttpRequest.getBody()` rebuilds the body from the request parameters, and
 * Spring Security's StrictHttpFirewall refuses parameter names and values with control or unassigned characters: a JSON
 * body sent as a form has a newline in its first "name", so the original answers 500 (RequestRejectedException).
 */
function rejectUnprintableFormFields(raw: Buffer): void {
  for (const [k, v] of new URLSearchParams(raw.toString('utf8'))) if (NOT_ALLOWED.test(k) || NOT_ALLOWED.test(v)) throw bootError(500);
}

function coerceString(v: unknown): string | null {
  if (v === null) return null;
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  throw badRequest();
}

/**
 * `@RequestBody` with `UNWRAP_ROOT_VALUE`: media type check (415), one root object named `root` (else 400),
 * string fields coerced from scalars, unknown fields ignored. Returns null when the body is JSON `null`.
 */
export function readBean(req: Request, root: string, fields: Record<string, FieldType>): Bean | null {
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const mt = mediaTypeOf(req.headers['content-type']);
  if (mt === undefined) {
    if (raw.length === 0) throw badRequest();
    throw new HttpFail(415, undefined, { accept: 'application/json, application/*+json' });
  }
  if (mt && mt.type === 'application' && mt.subtype === 'x-www-form-urlencoded' && req.method === 'POST')
    rejectUnprintableFormFields(raw);
  if (mt === null || !isJsonType(mt)) throw new HttpFail(415, undefined, { accept: 'application/json, application/*+json' });
  if (raw.length === 0) throw badRequest();
  let doc: unknown;
  try {
    doc = JSON.parse(raw.toString('utf8'));
  } catch {
    throw badRequest();
  }
  if (doc === null) throw badRequest();
  if (typeof doc !== 'object' || Array.isArray(doc)) throw badRequest();
  const keys = Object.keys(doc);
  if (keys.length !== 1 || keys[0] !== root) throw badRequest();
  const inner = (doc as Record<string, unknown>)[root];
  if (inner === null) throw badRequest();
  if (typeof inner !== 'object' || Array.isArray(inner)) throw badRequest();
  const out: Bean = {};
  for (const [name, type] of Object.entries(fields)) {
    if (!(name in (inner as object))) continue;
    const v = (inner as Record<string, unknown>)[name];
    if (type === 'string') out[name] = coerceString(v);
    else if (v === null) out[name] = null;
    else if (Array.isArray(v)) out[name] = v.map(coerceString);
    else throw badRequest();
  }
  return out;
}

export const str = (v: Bean[string]): string | null => (typeof v === 'string' ? v : null);

/** Spring `@NotBlank`. */
export const blank = (v: string | null): boolean => v === null || v.trim() === '';

/** `@RequestParam int name` with a default: empty means absent, repeated means "a,b" which is not an int. */
export function queryValue(q: unknown): string | undefined {
  if (q === undefined) return undefined;
  if (Array.isArray(q)) return q.join(',');
  return typeof q === 'string' ? q : undefined;
}
