import fs from 'node:fs';
import { parse as parseYaml } from 'yaml';
import type { CorpusRequest } from '../types.js';
import { type LoadResult, slug } from './shared.js';

type J = Record<string, unknown>;
const isObj = (v: unknown): v is J => !!v && typeof v === 'object' && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];

class Doc {
  constructor(public root: J) {}
  /** Resolves a local `$ref` (`#/components/schemas/X`). */
  ref(node: unknown, depth = 0): unknown {
    if (!isObj(node) || typeof node.$ref !== 'string' || depth > 20) return node;
    const target = node.$ref
      .replace(/^#\//, '')
      .split('/')
      .map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'))
      .reduce<unknown>((cur, k) => (isObj(cur) ? cur[k] : undefined), this.root);
    return target === undefined ? node : this.ref(target, depth + 1);
  }
}

const SAMPLE_STRINGS: [RegExp, string][] = [
  [/e-?mail/i, 'rwa-{{runId}}@example.com'],
  [/user-?name|login|handle/i, 'rwa_{{runId}}'],
  [/pass(word)?$/i, 'password123'],
  [/title|name/i, 'RWA sample {{runId}}'],
];

/** A valid-looking sample value for a schema. Prefers `example`, `default`, `enum`. */
export function sample(doc: Doc, schema: unknown, name = '', depth = 0): unknown {
  const s = doc.ref(schema);
  if (!isObj(s) || depth > 6) return null;
  if (s.example !== undefined) return s.example;
  if (Array.isArray(s.examples) && s.examples.length) return s.examples[0];
  if (s.default !== undefined) return s.default;
  if (Array.isArray(s.enum) && s.enum.length) return s.enum[0];
  if (Array.isArray(s.allOf)) {
    const parts = s.allOf.map((p) => sample(doc, p, name, depth + 1));
    return Object.assign({}, ...parts.filter(isObj));
  }
  for (const k of ['oneOf', 'anyOf'])
    if (Array.isArray(s[k]) && s[k].length) return sample(doc, s[k][0], name, depth + 1);
  const type = Array.isArray(s.type) ? s.type.find((t) => t !== 'null') : s.type;
  switch (type) {
    case 'object':
    case undefined: {
      if (!isObj(s.properties)) return type === 'object' ? {} : null;
      const out: J = {};
      for (const [k, v] of Object.entries(s.properties)) {
        const p = doc.ref(v);
        if (isObj(p) && p.readOnly) continue;
        out[k] = sample(doc, v, k, depth + 1);
      }
      return out;
    }
    case 'array':
      return [sample(doc, s.items, name, depth + 1)];
    case 'integer':
      return typeof s.minimum === 'number' ? s.minimum : 1;
    case 'number':
      return typeof s.minimum === 'number' ? s.minimum : 1.5;
    case 'boolean':
      return true;
    default: {
      const f = s.format;
      if (f === 'email') return 'rwa-{{runId}}@example.com';
      if (f === 'date-time') return '2026-01-01T00:00:00Z';
      if (f === 'date') return '2026-01-01';
      if (f === 'uuid') return '00000000-0000-4000-8000-000000000001';
      if (f === 'uri' || f === 'url') return 'https://example.com/';
      for (const [re, v] of SAMPLE_STRINGS) if (re.test(name)) return v;
      return 'string';
    }
  }
}

function paramValue(doc: Doc, p: J): string {
  const v = p.example ?? (isObj(p.schema) ? sample(doc, p.schema, String(p.name)) : 'x');
  return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v) : 'x';
}

function securityHeader(doc: Doc, op: J): [string, string] | undefined {
  const sec = arr(op.security ?? doc.root.security);
  if (sec.length === 0) return undefined;
  const schemes =
    isObj(doc.root.components) && isObj(doc.root.components.securitySchemes)
      ? doc.root.components.securitySchemes
      : {};
  for (const req of sec) {
    for (const name of Object.keys(isObj(req) ? req : {})) {
      const s = doc.ref((schemes as J)[name]);
      if (!isObj(s)) continue;
      if (s.type === 'http' && String(s.scheme).toLowerCase() === 'bearer')
        return ['Authorization', 'Bearer {{token}}'];
      if (s.type === 'http' && String(s.scheme).toLowerCase() === 'basic')
        return ['Authorization', 'Basic {{basic}}'];
      if (s.type === 'apiKey' && s.in === 'header') return [String(s.name), '{{token}}'];
    }
  }
  return undefined;
}

const authish = /login|signin|sign-in|register|signup|sign-up|auth|token/i;
const order = (r: CorpusRequest): number => {
  if (authish.test(r.path) && r.method === 'POST') return 0;
  return { POST: 1, GET: 2, PUT: 3, PATCH: 3, DELETE: 4 }[r.method] ?? 5;
};

/** Reads an OpenAPI 3.x document (JSON or YAML) and generates one valid-looking request per operation. */
export function importOpenApi(file: string): LoadResult {
  if (!fs.existsSync(file)) throw new Error(`OpenAPI document not found: ${file}`);
  const text = fs.readFileSync(file, 'utf8');
  const root = (file.endsWith('.json') ? JSON.parse(text) : parseYaml(text)) as unknown;
  if (!isObj(root) || !isObj(root.paths)) throw new Error(`${file} is not an OpenAPI document (no paths)`);
  const version = String(root.openapi ?? root.swagger ?? '');
  const warnings: string[] = [];
  if (!version.startsWith('3'))
    warnings.push(`openapi: version "${version}" is not 3.x, results may be incomplete`);
  const doc = new Doc(root);
  const requests: CorpusRequest[] = [];
  for (const [p, item0] of Object.entries(root.paths)) {
    const item = doc.ref(item0);
    if (!isObj(item)) continue;
    for (const m of METHODS) {
      const op = item[m];
      if (!isObj(op)) continue;
      const params = [...arr(item.parameters), ...arr(op.parameters)].map((x) => doc.ref(x)).filter(isObj);
      let pathText = p.replace(/\{([^}]+)\}/g, (_x, n: string) => `{{${n}}}`);
      const query: string[] = [];
      const headers: Record<string, string> = {};
      for (const q of params) {
        if (q.in === 'query' && q.required)
          query.push(`${encodeURIComponent(String(q.name))}=${encodeURIComponent(paramValue(doc, q))}`);
        if (q.in === 'header' && q.required) headers[String(q.name)] = paramValue(doc, q);
      }
      if (query.length) pathText += `?${query.join('&')}`;
      const sec = securityHeader(doc, op);
      if (sec) headers[sec[0]] = sec[1];
      let body: string | undefined;
      const rb = doc.ref(op.requestBody);
      if (isObj(rb) && isObj(rb.content)) {
        const json = Object.entries(rb.content).find(([ct]) => ct.includes('json'));
        if (json && isObj(json[1]))
          body = JSON.stringify(json[1].example ?? sample(doc, json[1].schema), null, 2);
        else
          warnings.push(
            `openapi: ${m.toUpperCase()} ${p}: only JSON request bodies are generated, sent without body`,
          );
      }
      const tag = arr(op.tags)[0];
      const area = slug(String(tag ?? p.split('/').filter((s) => s && !s.startsWith('{'))[0] ?? 'root'));
      const name = String(op.operationId ?? `${m} ${p}`);
      const codes = isObj(op.responses) ? Object.keys(op.responses).filter((c) => /^2\d\d$/.test(c)) : [];
      requests.push({
        id: `${area}/${slug(name)}`,
        area,
        name,
        source: 'openapi',
        method: m.toUpperCase(),
        path: pathText,
        headers,
        body,
        captures: [],
        expectStatus: codes.length ? Number(codes[0]) : undefined,
      });
    }
  }
  requests.sort((a, b) => order(a) - order(b));
  return { requests, vars: {}, warnings };
}
