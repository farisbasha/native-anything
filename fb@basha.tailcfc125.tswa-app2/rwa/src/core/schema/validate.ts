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

function check(v: Json, s: Schema, root: Schema, at: string, errs: string[]): void {
  if (s.$ref) {
    const name = s.$ref.replace('#/$defs/', '');
    const target = root.$defs?.[name];
    if (!target) errs.push(`${at}: unresolved $ref ${s.$ref}`);
    else check(v, target, root, at, errs);
    return;
  }
  if (s.const !== undefined && JSON.stringify(v) !== JSON.stringify(s.const)) {
    errs.push(`${at}: must be ${JSON.stringify(s.const)}`);
    return;
  }
  if (s.enum && !s.enum.some((e) => JSON.stringify(e) === JSON.stringify(v))) {
    errs.push(`${at}: must be one of ${s.enum.map((e) => JSON.stringify(e)).join(', ')}`);
    return;
  }
  if (s.type) {
    const ts = Array.isArray(s.type) ? s.type : [s.type];
    if (!ts.some((t) => isType(v, t))) {
      errs.push(`${at}: expected ${ts.join(' or ')}, got ${typeOf(v)}`);
      return;
    }
  }
  if (typeof v === 'number') {
    if (s.minimum !== undefined && v < s.minimum) errs.push(`${at}: ${v} is below ${s.minimum}`);
    if (s.maximum !== undefined && v > s.maximum) errs.push(`${at}: ${v} is above ${s.maximum}`);
  }
  if (typeof v === 'string' && s.minLength !== undefined && v.length < s.minLength)
    errs.push(`${at}: must not be shorter than ${s.minLength}`);
  if (typeof v === 'string' && s.pattern !== undefined && !new RegExp(s.pattern, 'u').test(v))
    errs.push(`${at}: "${v}" does not match ${s.pattern}`);
  if (Array.isArray(v) && s.minItems !== undefined && v.length < s.minItems)
    errs.push(`${at}: needs at least ${s.minItems} item(s)`);
  if (Array.isArray(v) && s.maxItems !== undefined && v.length > s.maxItems)
    errs.push(`${at}: allows at most ${s.maxItems} item(s)`);
  if (Array.isArray(v) && s.items) {
    for (const [i, x] of v.entries()) check(x, s.items, root, `${at}[${i}]`, errs);
  }
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const o = v as Record<string, Json>;
    for (const r of s.required ?? []) if (!(r in o)) errs.push(`${at}: missing required "${r}"`);
    for (const [k, x] of Object.entries(o)) {
      const p = s.properties?.[k];
      if (p) check(x, p, root, `${at}.${k}`, errs);
      else if (s.additionalProperties === false) errs.push(`${at}: unknown property "${k}"`);
      else if (s.additionalProperties && typeof s.additionalProperties === 'object')
        check(x, s.additionalProperties, root, `${at}.${k}`, errs);
    }
  }
}

export function validateAgainst(value: Json, schema: object): string[] {
  const errs: string[] = [];
  check(value, schema as Schema, schema as Schema, '$', errs);
  return errs;
}

export const PARITY_REPORT_SCHEMA_ID = 'rewrite-anything/parity-report@0';

export function loadParityReportSchema(): object {
  const f = path.join(import.meta.dirname, 'parity-report.v0.json');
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
  const errs = validateAgainst(report, loadParityReportSchema());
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
