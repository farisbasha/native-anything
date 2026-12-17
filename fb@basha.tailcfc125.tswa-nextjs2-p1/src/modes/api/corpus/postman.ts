import fs from 'node:fs';
import type { Capture, CorpusRequest } from '../types.js';
import { type LoadResult, slug, stripBase } from './shared.js';

type J = Record<string, unknown>;
const isObj = (v: unknown): v is J => !!v && typeof v === 'object' && !Array.isArray(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

interface Auth {
  header?: [string, string];
}

function authOf(a: unknown): Auth | undefined {
  if (!isObj(a)) return undefined;
  if (a.type === 'noauth') return {};
  if (a.type === 'bearer') {
    const t = arr(a.bearer).find((x) => isObj(x) && x.key === 'token');
    return { header: ['Authorization', `Bearer ${isObj(t) ? (str(t.value) ?? '') : ''}`] };
  }
  if (a.type === 'apikey') {
    const get = (k: string) => {
      const x = arr(a.apikey).find((y) => isObj(y) && y.key === k);
      return isObj(x) ? str(x.value) : undefined;
    };
    if ((get('in') ?? 'header') === 'header')
      return { header: [get('key') ?? 'X-API-Key', get('value') ?? ''] };
  }
  return undefined;
}

function scriptLines(events: unknown, listen: string): string {
  for (const e of arr(events)) {
    if (!isObj(e) || e.listen !== listen || !isObj(e.script)) continue;
    const ex = e.script.exec;
    return Array.isArray(ex) ? ex.join('\n') : (str(ex) ?? '');
  }
  return '';
}

const JSON_ROOTS = ['pm.response.json()', 'jsonData', 'responseJson', 'responseBody', 'json', 'data', 'body'];

function expr2from(expr: string, aliases: Set<string>): string | undefined {
  const e = expr.trim();
  const roots = [...JSON_ROOTS, ...aliases].map((r) => r.replace(/[().]/g, (c) => `\\${c}`));
  const m = new RegExp(`(?:${roots.join('|')})((?:\\.[\\w$]+|\\[\\d+\\]|\\['[^']+'\\])+)`).exec(e);
  if (m) return `body${m[1].replace(/\['([^']+)'\]/g, '.$1')}`;
  const h = /pm\.response\.headers\.get\(['"]([^'"]+)['"]\)/.exec(e);
  if (h) return `header.${h[1].toLowerCase()}`;
  if (/pm\.response\.code/.test(e)) return 'status';
  return undefined;
}

/** Variables set in a test script from the response, and the status the script asserts. */
export function parseTestScript(script: string): { captures: Capture[]; expectStatus?: number } {
  const captures: Capture[] = [];
  const aliases = new Set<string>();
  for (const m of script.matchAll(/(?:var|let|const)\s+(\w+)\s*=\s*pm\.response\.json\(\)/g))
    aliases.add(m[1]);
  const setter =
    /pm\.(?:environment|collectionVariables|globals|variables)\.set\(\s*['"]([\w.-]+)['"]\s*,\s*([^;\n]+?)\s*\)\s*;?\s*$/gm;
  for (const m of script.matchAll(setter)) {
    const from = expr2from(m[2], aliases);
    if (from && !captures.some((c) => c.var === m[1])) captures.push({ var: m[1], from });
  }
  let expectStatus: number | undefined;
  const st =
    /to\.have\.status\(\s*(\d{3})\s*\)/.exec(script) ??
    /pm\.response\.code\s*\)\.to\.(?:eql|equal)\(\s*(\d{3})\s*\)/.exec(script) ??
    /pm\.expect\(pm\.response\.code\)\.to\.(?:eql|equal)\(\s*(\d{3})\s*\)/.exec(script);
  if (st) expectStatus = Number(st[1]);
  return { captures, expectStatus };
}

function urlOf(u: unknown): string {
  if (typeof u === 'string') return u;
  if (!isObj(u)) return '';
  const raw = str(u.raw);
  if (raw) return raw;
  const host = arr(u.host).join('.');
  const p = arr(u.path).join('/');
  const q = arr(u.query)
    .filter((x) => isObj(x) && !x.disabled)
    .map((x) => `${(x as J).key}=${(x as J).value ?? ''}`)
    .join('&');
  return `${host}/${p}${q ? `?${q}` : ''}`;
}

function bodyOf(
  b: unknown,
  warn: (m: string) => void,
  where: string,
): { body?: string; contentType?: string } {
  if (!isObj(b)) return {};
  if (b.mode === 'raw') {
    const lang = isObj(b.options) && isObj(b.options.raw) ? str(b.options.raw.language) : undefined;
    const ct = lang === 'text' ? 'text/plain' : lang === 'xml' ? 'application/xml' : undefined;
    return { body: str(b.raw), contentType: ct };
  }
  if (b.mode === 'urlencoded')
    return {
      body: arr(b.urlencoded)
        .filter((x) => isObj(x) && !x.disabled)
        .map(
          (x) =>
            `${encodeURIComponent(String((x as J).key))}=${encodeURIComponent(String((x as J).value ?? ''))}`,
        )
        .join('&'),
      contentType: 'application/x-www-form-urlencoded',
    };
  if (b.mode) warn(`postman: ${where}: body mode "${String(b.mode)}" is not supported, sent without body`);
  return {};
}

/** Reads a Postman collection v2.1 (and optionally an environment file). */
export function importPostman(file: string, envFile?: string): LoadResult {
  if (!fs.existsSync(file)) throw new Error(`Postman collection not found: ${file}`);
  const col = JSON.parse(fs.readFileSync(file, 'utf8')) as J;
  const schema = isObj(col.info) ? str(col.info.schema) : undefined;
  if (!isObj(col.info) || !Array.isArray(col.item))
    throw new Error(`${file} is not a Postman collection (needs info and item)`);
  const warnings: string[] = [];
  if (schema && !/v2\.[01]/.test(schema))
    warnings.push(`postman: schema ${schema} is not v2.0/v2.1, trying anyway`);
  const baseVars = new Set(['baseUrl', 'base_url', 'host', 'url', 'baseURL', 'server']);
  const vars: Record<string, string> = {};
  for (const v of arr(col.variable))
    if (isObj(v) && str(v.key) && !baseVars.has(String(v.key))) vars[String(v.key)] = String(v.value ?? '');
  if (envFile) {
    const env = JSON.parse(fs.readFileSync(envFile, 'utf8')) as J;
    for (const v of arr(env.values))
      if (isObj(v) && v.enabled !== false && str(v.key) && !baseVars.has(String(v.key)))
        vars[String(v.key)] = String(v.value ?? '');
  }
  const requests: CorpusRequest[] = [];
  const walk = (items: unknown[], area: string, inherited: Auth | undefined, trail: string[]) => {
    for (const it of items) {
      if (!isObj(it)) continue;
      if (Array.isArray(it.item)) {
        const a = authOf(it.auth) ?? inherited;
        walk(it.item, area === 'root' ? slug(String(it.name ?? 'folder')) : area, a, [
          ...trail,
          String(it.name ?? ''),
        ]);
        continue;
      }
      const r = it.request;
      if (!isObj(r)) continue;
      const name = String(it.name ?? 'request');
      const headers: Record<string, string> = {};
      for (const h of arr(r.header))
        if (isObj(h) && !h.disabled && str(h.key)) headers[String(h.key)] = String(h.value ?? '');
      const auth = authOf(r.auth) ?? inherited;
      if (
        auth?.header &&
        !Object.keys(headers).some((k) => k.toLowerCase() === auth.header?.[0].toLowerCase())
      )
        headers[auth.header[0]] = auth.header[1];
      const { body, contentType } = bodyOf(r.body, (m) => warnings.push(m), [...trail, name].join('/'));
      const t = parseTestScript(scriptLines(it.event, 'test'));
      const pre = scriptLines(it.event, 'prerequest');
      if (
        /pm\.(sendRequest|execution\.setNextRequest)|postman\.setNextRequest/.test(
          pre + scriptLines(it.event, 'test'),
        )
      )
        warnings.push(`postman: ${[...trail, name].join('/')}: scripted flow control is not supported`);
      const idx = requests.length + 1;
      requests.push({
        id: `${area}/${String(idx).padStart(3, '0')}-${slug(name)}`,
        area,
        name,
        source: 'postman',
        method: String(r.method ?? 'GET').toUpperCase(),
        path: stripBase(urlOf(r.url), baseVars),
        headers,
        body,
        contentType,
        captures: t.captures,
        expectStatus: t.expectStatus,
      });
    }
  };
  walk(col.item, 'root', authOf(col.auth), []);
  return { requests, vars, warnings };
}
