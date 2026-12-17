import { matchPatternError } from './replay/http.js';
import { isBase64 } from './replay/multipart.js';
import type { CommandSpec, FormSpec, RequestInput, SideOverride } from './types.js';

/** Small helpers the API config parser and the registered adapters use to read and validate JSON config. Internal. */
export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

export class P {
  problems: string[] = [];
  err(at: string, msg: string) {
    this.problems.push(`${at}: ${msg}`);
  }
  str(o: Obj, k: string, at: string, required = false): string | undefined {
    const v = o[k];
    if (v === undefined) {
      if (required) this.err(`${at}.${k}`, 'is required');
      return undefined;
    }
    if (typeof v !== 'string' || (required && v.length === 0)) {
      this.err(`${at}.${k}`, 'must be a non-empty string');
      return undefined;
    }
    return v;
  }
  num(o: Obj, k: string, at: string, min = 0): number | undefined {
    const v = o[k];
    if (v === undefined) return undefined;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < min) {
      this.err(`${at}.${k}`, `must be a number >= ${min}`);
      return undefined;
    }
    return v;
  }
  bool(o: Obj, k: string, at: string): boolean | undefined {
    const v = o[k];
    if (v === undefined) return undefined;
    if (typeof v !== 'boolean') {
      this.err(`${at}.${k}`, 'must be true or false');
      return undefined;
    }
    return v;
  }
  strs(o: Obj, k: string, at: string): string[] | undefined {
    const v = o[k];
    if (v === undefined) return undefined;
    if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) {
      this.err(`${at}.${k}`, 'must be a list of strings');
      return undefined;
    }
    return v as string[];
  }
  rec(o: Obj, k: string, at: string): Record<string, string> | undefined {
    const v = o[k];
    if (v === undefined) return undefined;
    if (!isObj(v) || Object.values(v).some((x) => typeof x !== 'string')) {
      this.err(`${at}.${k}`, 'must be an object of strings');
      return undefined;
    }
    return v as Record<string, string>;
  }
  obj(o: Obj, k: string, at: string, required = false): Obj | undefined {
    const v = o[k];
    if (v === undefined) {
      if (required) this.err(`${at}.${k}`, 'is required');
      return undefined;
    }
    if (!isObj(v)) {
      this.err(`${at}.${k}`, 'must be an object');
      return undefined;
    }
    return v;
  }
}

function unknownKeys(p: P, o: Obj, allowed: string[], at: string) {
  for (const k of Object.keys(o))
    if (!allowed.includes(k))
      p.err(`${at}.${k}`, `is not a known field here (allowed: ${allowed.join(', ')})`);
}

const hasContentType = (h: Record<string, string> | undefined) =>
  !!h && Object.keys(h).some((k) => k.toLowerCase() === 'content-type');

/** `{ fields: {name: value}, files: [{field, filename, contentType?, text | base64}], trailingFields? }`: a multipart body (replay/multipart.ts). */
export function formSpec(p: P, v: unknown, at: string): FormSpec | undefined {
  if (!isObj(v)) {
    p.err(at, 'must be an object {fields, files}');
    return undefined;
  }
  unknownKeys(p, v, ['fields', 'files', 'trailingFields'], at);
  const fields = p.rec(v, 'fields', at);
  const trailingFields = p.rec(v, 'trailingFields', at);
  const files: NonNullable<FormSpec['files']> = [];
  if (v.files !== undefined && !Array.isArray(v.files)) p.err(`${at}.files`, 'must be a list');
  else
    for (const [i, f] of (Array.isArray(v.files) ? v.files : []).entries()) {
      const fa = `${at}.files[${i}]`;
      if (!isObj(f)) {
        p.err(fa, 'must be an object {field, filename, text | base64}');
        continue;
      }
      unknownKeys(p, f, ['field', 'filename', 'contentType', 'text', 'base64'], fa);
      const field = p.str(f, 'field', fa, true);
      const filename = p.str(f, 'filename', fa, true);
      const text = p.str(f, 'text', fa);
      const base64 = p.str(f, 'base64', fa);
      if ((text === undefined) === (base64 === undefined))
        p.err(fa, 'needs exactly one of "text" (UTF-8 content) and "base64" (binary content)');
      if (base64 !== undefined && !isBase64(base64)) p.err(`${fa}.base64`, 'is not valid base64');
      if (field && filename)
        files.push({ field, filename, contentType: p.str(f, 'contentType', fa), text, base64 });
    }
  if (!fields && files.length === 0 && !trailingFields)
    p.err(at, 'needs at least one entry in "fields", "files" or "trailingFields"');
  return { fields, files: files.length ? files : undefined, trailingFields };
}

function contentTypeOf(p: P, o: Obj, at: string): string | null | undefined {
  if (o.contentType === null) return null;
  return p.str(o, 'contentType', at);
}

/** Checks that a request has one kind of body, and a form brings its own Content-Type. */
function bodyRules(p: P, o: Obj, headers: Record<string, string> | undefined, at: string) {
  const kinds = ['json', 'body', 'form'].filter((k) => o[k] !== undefined);
  if (kinds.length > 1) p.err(at, `has ${kinds.join(' and ')}: give only one of json, body, form`);
  if (o.form !== undefined && hasContentType(headers))
    p.err(`${at}.headers`, 'must not set Content-Type when "form" is used: the multipart boundary sets it');
  if (o.form !== undefined && o.contentType !== undefined)
    p.err(`${at}.contentType`, 'must not be set when "form" is used: the multipart boundary sets it');
}

function sideOverride(p: P, v: unknown, at: string): SideOverride | undefined {
  if (!isObj(v)) {
    p.err(at, 'must be an object');
    return undefined;
  }
  unknownKeys(p, v, ['method', 'path', 'headers', 'json', 'body', 'contentType', 'form'], at);
  const headers = p.rec(v, 'headers', at);
  bodyRules(p, v, headers, at);
  return {
    method: p.str(v, 'method', at)?.toUpperCase(),
    path: p.str(v, 'path', at),
    headers,
    json: v.json,
    body: p.str(v, 'body', at),
    contentType: contentTypeOf(p, v, at),
    form: v.form !== undefined ? formSpec(p, v.form, `${at}.form`) : undefined,
  };
}

function sidesOf(p: P, v: unknown, at: string): RequestInput['sides'] {
  if (v === undefined) return undefined;
  if (!isObj(v)) {
    p.err(at, 'must be an object {old?, new?}');
    return undefined;
  }
  unknownKeys(p, v, ['old', 'new'], at);
  const out: NonNullable<RequestInput['sides']> = {};
  for (const k of ['old', 'new'] as const)
    if (v[k] !== undefined) {
      const o = sideOverride(p, v[k], `${at}.${k}`);
      if (o) out[k] = o;
    }
  return out;
}

export function requestInput(p: P, v: unknown, at: string): RequestInput | undefined {
  if (!isObj(v)) {
    p.err(at, 'must be an object');
    return undefined;
  }
  const method = p.str(v, 'method', at, true);
  const pth = p.str(v, 'path', at, true);
  if (!method || !pth) return undefined;
  const caps = v.captures;
  if (caps !== undefined && (!Array.isArray(caps) || caps.some((c) => !isObj(c) || !c.var || !c.from)))
    p.err(`${at}.captures`, 'must be a list of {var, from}');
  else if (Array.isArray(caps))
    for (const [i, c] of caps.entries()) {
      const from = String((c as { from: unknown }).from);
      if (!from.startsWith('match:')) continue;
      const err = matchPatternError(from.slice(6));
      if (err) p.err(`${at}.captures[${i}].from`, err);
    }
  const headers = p.rec(v, 'headers', at);
  bodyRules(p, v, headers, at);
  return {
    id: p.str(v, 'id', at),
    method: method.toUpperCase(),
    path: pth,
    headers,
    json: v.json,
    body: p.str(v, 'body', at),
    contentType: contentTypeOf(p, v, at),
    form: v.form !== undefined ? formSpec(p, v.form, `${at}.form`) : undefined,
    sides: sidesOf(p, v.sides, `${at}.sides`),
    captures: Array.isArray(caps) ? (caps as RequestInput['captures']) : undefined,
    expectStatus: p.num(v, 'expectStatus', at, 100),
  };
}

/** `command`, `options` and `timeoutMs` of an adapter that is run as a command (command-adapter protocol). */
export function commandSpec(p: P, o: Obj, at: string): CommandSpec | undefined {
  const command = p.str(o, 'command', at, true);
  if (!command) return undefined;
  return { command, options: p.obj(o, 'options', at), timeoutMs: p.num(o, 'timeoutMs', at, 1) };
}
