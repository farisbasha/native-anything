import fs from 'node:fs';
import path from 'node:path';
import type { Capture, CorpusRequest } from '../types.js';
import { type LoadResult, slug, stripBase } from './shared.js';

interface Blocks {
  [name: string]: string;
}

/** Splits a .bru file into its top-level blocks (`name { ... }` with the closing brace in column 0). */
export function parseBlocks(text: string): Blocks {
  const out: Blocks = {};
  const re = /^([A-Za-z][\w:.-]*)\s*\{[ \t]*\r?\n([\s\S]*?)^\}/gm;
  for (const m of text.matchAll(re)) out[m[1]] = m[2];
  return out;
}

const dedent = (s: string): string => {
  const lines = s.replace(/\s+$/, '').split(/\r?\n/);
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => /^\s*/.exec(l)?.[0].length ?? 0));
  return lines.map((l) => l.slice(Number.isFinite(indent) ? indent : 0)).join('\n');
};

function pairs(block: string | undefined): [string, string, boolean][] {
  if (!block) return [];
  const out: [string, string, boolean][] = [];
  for (const line of block.split(/\r?\n/)) {
    const m = /^\s*(~?)([^:]+?):\s*(.*)$/.exec(line);
    if (m) out.push([m[2].trim(), m[3].trim(), m[1] === '~']);
  }
  return out;
}

/** `res.body.a.b`, `res.body[0].id`, `res.headers.location`, `res.getHeader("x")`. */
export function captureFromExpr(expr: string): string | undefined {
  const e = expr.trim().replace(/;$/, '').trim();
  let m = /^res\.body((?:\.[\w$]+|\[\d+\])*)$/.exec(e);
  if (m) return `body${m[1]}`.replace(/^body\./, 'body.');
  m = /^res\.headers\.([\w-]+)$/.exec(e) ?? /^res\.getHeader\(['"]([^'"]+)['"]\)$/.exec(e);
  if (m) return `header.${m[1].toLowerCase()}`;
  if (/^res\.(status|getStatus\(\))$/.test(e)) return 'status';
  return undefined;
}

export interface BruFile {
  name: string;
  seq: number;
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: string;
  contentType?: string;
  captures: Capture[];
  expectStatus?: number;
}

export function parseBru(text: string): BruFile | undefined {
  const b = parseBlocks(text);
  const methodKey = ['get', 'post', 'put', 'delete', 'patch', 'options', 'head'].find((k) => k in b);
  if (!methodKey) return undefined;
  const meta = Object.fromEntries(pairs(b.meta).map(([k, v]) => [k, v]));
  const head = Object.fromEntries(pairs(b[methodKey]).map(([k, v]) => [k, v]));
  const headers: Record<string, string> = {};
  for (const [k, v, disabled] of pairs(b.headers)) if (!disabled) headers[k] = v;
  const bearer = pairs(b['auth:bearer']).find(([k]) => k === 'token');
  if (bearer && !headers.Authorization) headers.Authorization = `Bearer ${bearer[1]}`;
  let body: string | undefined;
  let contentType: string | undefined;
  if (b['body:json'] !== undefined) body = dedent(b['body:json']);
  else if (b['body:text'] !== undefined) {
    body = dedent(b['body:text']);
    contentType = 'text/plain';
  } else if (b['body:xml'] !== undefined) {
    body = dedent(b['body:xml']);
    contentType = 'application/xml';
  } else if (b['body:form-urlencoded'] !== undefined) {
    body = pairs(b['body:form-urlencoded'])
      .filter(([, , d]) => !d)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
    contentType = 'application/x-www-form-urlencoded';
  }
  const captures: Capture[] = [];
  for (const [k, v] of pairs(b['vars:post-response'])) {
    const from = captureFromExpr(v);
    if (from) captures.push({ var: k, from });
  }
  const script = b['script:post-response'] ?? '';
  for (const m of script.matchAll(/bru\.setVar\(\s*['"]([\w.-]+)['"]\s*,\s*([^)]+?)\s*\)/g)) {
    const from = captureFromExpr(m[2]);
    if (from && !captures.some((c) => c.var === m[1])) captures.push({ var: m[1], from });
  }
  let expectStatus: number | undefined;
  const st = /res\.status:\s*eq\s*(\d+)/.exec(b.assert ?? '');
  if (st) expectStatus = Number(st[1]);
  return {
    name: meta.name ?? '',
    seq: Number(meta.seq ?? Number.MAX_SAFE_INTEGER),
    method: methodKey.toUpperCase(),
    url: head.url ?? '',
    headers,
    body,
    contentType,
    captures,
    expectStatus,
  };
}

function listBru(dir: string): string[] {
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.bru'))
    .filter((f) => f !== 'collection.bru' && f !== 'folder.bru');
}

/** Variables of `environments/*.bru` (first file, sorted); the base URL variable is not needed here. */
function readEnv(root: string): Record<string, string> {
  const dir = path.join(root, 'environments');
  if (!fs.existsSync(dir)) return {};
  const first = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.bru'))
    .sort()[0];
  if (!first) return {};
  const b = parseBlocks(fs.readFileSync(path.join(dir, first), 'utf8'));
  return Object.fromEntries(
    pairs(b.vars)
      .filter(([, , d]) => !d)
      .map(([k, v]) => [k, v]),
  );
}

/** Reads a Bruno collection folder (`bruno.json` + folders of `.bru` files). */
export function importBruno(root: string): LoadResult {
  const requests: CorpusRequest[] = [];
  const warnings: string[] = [];
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory())
    throw new Error(`Bruno collection folder not found: ${root}`);
  const env = readEnv(root);
  const baseVars = new Set(['host', 'baseUrl', 'base_url', 'baseURL', 'url', 'server']);
  const folders = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'environments' && !d.name.startsWith('.'))
    .map((d) => d.name)
    .sort();
  const groups: [string, string][] = [
    ['root', root],
    ...folders.map((f): [string, string] => [f, path.join(root, f)]),
  ];
  for (const [area, dir] of groups) {
    const files = listBru(dir)
      .map((f) => {
        const parsed = parseBru(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (!parsed) warnings.push(`bruno: ${area}/${f}: no HTTP method block, skipped`);
        return { f, parsed };
      })
      .filter((x) => x.parsed)
      .sort((a, b) => (a.parsed?.seq ?? 0) - (b.parsed?.seq ?? 0) || a.f.localeCompare(b.f));
    for (const { f, parsed: p } of files) {
      if (!p) continue;
      const id = `${area}/${f.replace(/\.bru$/, '')}`;
      requests.push({
        id,
        area,
        name: p.name || slug(f),
        source: 'bruno',
        method: p.method,
        path: stripBase(p.url, baseVars),
        headers: p.headers,
        body: p.body,
        contentType: p.contentType,
        captures: p.captures,
        expectStatus: p.expectStatus,
      });
    }
  }
  const vars: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) if (!baseVars.has(k)) vars[k] = v;
  return { requests, vars, warnings };
}
