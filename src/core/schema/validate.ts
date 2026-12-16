import fs from 'node:fs';
import path from 'node:path';

/** Small JSON Schema subset validator (no dependencies): enough for the report schemas. */
type Json = unknown;
interface Schema {
  $ref?: string;
  type?: string | string[];
  enum?: Json[];
  const?: Json;
  required?: string[];
  properties?: Record<string, Schema>;
  additionalProperties?: boolean | Schema;
  items?: Schema;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  pattern?: string;
  minItems?: number;
  maxItems?: number;
  $defs?: Record<string, Schema>;
}

const typeOf = (v: Json): string =>
  v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;

function isType(v: Json, t: string): boolean {
  if (t === 'number') return typeof v === 'number' && Number.isFinite(v);
  if (t === 'integer') return typeof v === 'number' && Number.isInteger(v);
  return typeOf(v) === t;
}

/** One schema error: `at` is the `$.a.b[0]` path used in messages, `ptr` the RFC 6901 segments. */
interface SchemaError {
  at: string;
  ptr: string[];
  msg: string;
}

function check(v: Json, s: Schema, root: Schema, at: string, ptr: string[], errs: SchemaError[]): void {
  const err = (msg: string) => errs.push({ at, ptr, msg });
  if (s.$ref) {
    const name = s.$ref.replace('#/$defs/', '');
    const target = root.$defs?.[name];
    if (!target) err(`unresolved $ref ${s.$ref}`);
    else check(v, target, root, at, ptr, errs);
    return;
  }
  if (s.const !== undefined && JSON.stringify(v) !== JSON.stringify(s.const)) {
    err(`must be ${JSON.stringify(s.const)}`);
    return;
  }
  if (s.enum && !s.enum.some((e) => JSON.stringify(e) === JSON.stringify(v))) {
    err(`must be one of ${s.enum.map((e) => JSON.stringify(e)).join(', ')}`);
    return;
  }
  if (s.type) {
    const ts = Array.isArray(s.type) ? s.type : [s.type];
    if (!ts.some((t) => isType(v, t))) {
      err(`expected ${ts.join(' or ')}, got ${typeOf(v)}`);
      return;
    }
  }
  if (typeof v === 'number') {
    if (s.minimum !== undefined && v < s.minimum) err(`${v} is below ${s.minimum}`);
    if (s.maximum !== undefined && v > s.maximum) err(`${v} is above ${s.maximum}`);
  }
  if (typeof v === 'string' && s.minLength !== undefined && v.length < s.minLength)
    err(`must not be shorter than ${s.minLength}`);
  if (typeof v === 'string' && s.pattern !== undefined && !new RegExp(s.pattern, 'u').test(v))
    err(`"${v}" does not match ${s.pattern}`);
  if (Array.isArray(v) && s.minItems !== undefined && v.length < s.minItems)
    err(`needs at least ${s.minItems} item(s)`);
  if (Array.isArray(v) && s.maxItems !== undefined && v.length > s.maxItems)
    err(`allows at most ${s.maxItems} item(s)`);
  if (Array.isArray(v) && s.items) {
    for (const [i, x] of v.entries()) check(x, s.items, root, `${at}[${i}]`, [...ptr, String(i)], errs);
  }
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const o = v as Record<string, Json>;
    for (const r of s.required ?? []) if (!(r in o)) err(`missing required "${r}"`);
    for (const [k, x] of Object.entries(o)) {
      const p = s.properties?.[k];
      if (p) check(x, p, root, `${at}.${k}`, [...ptr, k], errs);
      else if (s.additionalProperties === false) err(`unknown property "${k}"`);
      else if (s.additionalProperties && typeof s.additionalProperties === 'object')
        check(x, s.additionalProperties, root, `${at}.${k}`, [...ptr, k], errs);
    }
  }
}

/** RFC 6901 pointer from path segments (`""` is the document root). */
export const toPointer = (segs: string[]): string =>
  segs.map((s) => `/${s.replace(/~/g, '~0').replace(/\//g, '~1')}`).join('');

/** Like validateAgainst, with an RFC 6901 pointer per error (unit ids used as keys may contain dots or slashes). */
export function validateAgainstDetailed(value: Json, schema: object): { pointer: string; message: string }[] {
  const errs: SchemaError[] = [];
  check(value, schema as Schema, schema as Schema, '$', [], errs);
  return errs.map((e) => ({ pointer: toPointer(e.ptr), message: e.msg }));
}

export function validateAgainst(value: Json, schema: object): string[] {
  const errs: SchemaError[] = [];
  check(value, schema as Schema, schema as Schema, '$', [], errs);
  return errs.map((e) => `${e.at}: ${e.msg}`);
}

export const PARITY_REPORT_SCHEMA_ID = 'rewrite-anything/proof-report@0';
/** Report schema ids this version reads: the current one and the name used before 0.3.0-alpha.3. */
export const REPORT_SCHEMA_IDS = [PARITY_REPORT_SCHEMA_ID, 'rewrite-anything/parity-report@0'] as const;

export function loadParityReportSchema(): object {
  const f = path.join(import.meta.dirname, 'proof-report.v0.json');
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

interface ReportLike {
  corpus?: { count?: number; items?: { id: string }[] };
  results?: { id: string; status: string; waivers?: string[] }[];
  summary?: Record<string, unknown>;
  waivers?: { id: string }[];
}

/** Schema check plus cross-field rules the schema cannot express. Returns error lines (empty = valid). */
export function validateParityReport(report: Json): string[] {
  // Reports written before 0.3.0-alpha.3 carry the older schema id; they are the same format.
  const current =
    report &&
    typeof report === 'object' &&
    !Array.isArray(report) &&
    (report as { schema?: unknown }).schema === REPORT_SCHEMA_IDS[1]
      ? { ...report, schema: PARITY_REPORT_SCHEMA_ID }
      : report;
  const errs = validateAgainst(current, loadParityReportSchema());
  if (errs.length) return errs;
  const r = report as ReportLike;
  const ids = new Set((r.corpus?.items ?? []).map((i) => i.id));
  if (r.corpus?.count !== ids.size)
    errs.push(`$.corpus.count (${r.corpus?.count}) must equal the number of items (${ids.size})`);
  const seen = new Set<string>();
  const waiverIds = new Set((r.waivers ?? []).map((w) => w.id));
  const counts: Record<string, number> = { pass: 0, candidate: 0, close: 0, fail: 0 };
  for (const [i, res] of (r.results ?? []).entries()) {
    if (!ids.has(res.id)) errs.push(`$.results[${i}]: "${res.id}" is not in the corpus`);
    if (seen.has(res.id)) errs.push(`$.results[${i}]: duplicate result for "${res.id}"`);
    seen.add(res.id);
    counts[res.status] = (counts[res.status] ?? 0) + 1;
    for (const w of res.waivers ?? [])
      if (!waiverIds.has(w)) errs.push(`$.results[${i}]: waiver "${w}" is not declared in waivers`);
  }
  for (const id of ids) if (!seen.has(id)) errs.push(`$.results: corpus item "${id}" has no result`);
  const s = r.summary ?? {};
  if (s.total !== (r.results ?? []).length) errs.push('$.summary.total must equal the number of results');
  for (const k of ['pass', 'candidate', 'close', 'fail'])
    if ((s[k] ?? 0) !== counts[k]) errs.push(`$.summary.${k} is ${s[k] ?? 0} but results have ${counts[k]}`);
  const want = counts.pass === (r.results ?? []).length && (r.results ?? []).length > 0 ? 'pass' : 'fail';
  if (s.verdict !== want) errs.push(`$.summary.verdict must be "${want}"`);
  return errs;
}
