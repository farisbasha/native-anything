import type { ApiConfig, CorpusRequest, Exchange, Side } from '../types.js';
import { asVarValue, dig, substitute } from '../vars.js';
import { cookieValue, send, type WireRequest } from './http.js';

export interface ResolvedRequest extends WireRequest {
  unresolved: string[];
}

export type Vars = Map<string, string>;

/** Variables every request can use: run id, base URL, config vars, corpus vars. */
export function initialVars(cfg: ApiConfig, side: Side, corpusVars: Record<string, string>): Vars {
  const v: Vars = new Map(Object.entries({ ...corpusVars, ...cfg.chain.vars }));
  v.set('runId', cfg.determinism.runId);
  v.set('uid', cfg.determinism.runId);
  const base = cfg[side].baseUrl;
  v.set('host', base);
  v.set('baseUrl', base);
  return v;
}

const isJsonType = (ct: string | undefined | null) => !ct || /json/i.test(ct);

/** Substitutes variables into a corpus request. Missing variables are reported, not guessed. */
export function resolve(req: CorpusRequest, vars: Vars, cfg: ApiConfig): ResolvedRequest {
  const unresolved = new Set<string>();
  const take = <T extends { unresolved: string[] }>(r: T): T => {
    for (const u of r.unresolved) unresolved.add(u);
    return r;
  };
  const p = take(substitute(req.path, vars, 'url'));
  // `{{x}}` inside a path is encoded, but a query string already written by the author is kept verbatim
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers)) headers[k] = take(substitute(v, vars, 'raw')).text;
  let body: string | undefined;
  if (req.body !== undefined) {
    const jsonBody = isJsonType(req.contentType ?? headers['Content-Type'] ?? headers['content-type']);
    body = take(substitute(req.body, vars, jsonBody ? 'json' : 'raw')).text;
    const has = Object.keys(headers).some((k) => k.toLowerCase() === 'content-type');
    if (!has && req.contentType !== null) headers['Content-Type'] = req.contentType ?? 'application/json';
  }
  for (const [k, v] of Object.entries(cfg.headers)) {
    if (!Object.keys(headers).some((h) => h.toLowerCase() === k.toLowerCase()))
      headers[k] = take(substitute(v, vars, 'raw')).text;
  }
  if (cfg.determinism.clockHeader && cfg.determinism.clock)
    headers[cfg.determinism.clockHeader] = cfg.determinism.clock;
  return { method: req.method, path: fixPath(p.text), headers, body, unresolved: [...unresolved] };
}

/** `{{x}}` in the query part was URL-encoded already; nothing else to fix, but keep one normal form. */
const fixPath = (p: string): string => (p.startsWith('/') || p.startsWith('?') ? p : `/${p}`);

/** BFS for the first key in `keys` holding a scalar. Shallowest match wins. */
export function autoCapture(json: unknown, keys: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  const queue: unknown[] = [json];
  let seen = 0;
  while (queue.length && seen++ < 500 && Object.keys(out).length < keys.length) {
    const cur = queue.shift();
    if (Array.isArray(cur)) queue.push(...cur.slice(0, 5));
    else if (cur && typeof cur === 'object') {
      for (const [k, v] of Object.entries(cur as Record<string, unknown>)) {
        if (keys.includes(k) && out[k] === undefined) {
          const s = asVarValue(v);
          if (s !== undefined && s !== '') out[k] = s;
        }
        if (v && typeof v === 'object') queue.push(v);
      }
    }
  }
  return out;
}

export interface ExecOptions {
  /** Record explicit captures and auto-capture into `vars`. */
  capture: boolean;
  timeoutMs: number;
}

/** Sends one resolved request and records the exchange. Applies captures to `vars` when asked to. */
export async function execute(
  cfg: ApiConfig,
  side: Side,
  run: string,
  req: CorpusRequest,
  vars: Vars,
  opts: ExecOptions,
): Promise<Exchange> {
  const r = resolve(req, vars, cfg);
  const res = await send(cfg[side].baseUrl, r, opts.timeoutMs);
  const captured: Record<string, string> = {};
  if (res.status > 0) {
    const explicit = new Set<string>();
    if (opts.capture)
      for (const c of req.captures) {
        let v: unknown;
        if (c.from === 'status') v = res.status;
        else if (c.from.startsWith('header.')) v = res.headers[c.from.slice(7).toLowerCase()];
        else if (c.from.startsWith('cookie.')) v = cookieValue(res.setCookies, c.from.slice(7));
        else if (c.from === 'body') v = res.json;
        else if (c.from.startsWith('body')) v = dig(res.json, c.from.replace(/^body\.?/, ''));
        const s = asVarValue(v);
        if (s !== undefined) {
          captured[c.var] = s;
          explicit.add(c.var);
        }
      }
    if (res.status >= 200 && res.status < 300 && res.json !== undefined) {
      // values the response made up (ids, slugs, tokens) are recorded so the comparators can mask them,
      // but only requests that capture feed them into later requests
      for (const [k, v] of Object.entries(autoCapture(res.json, cfg.chain.autoCaptureKeys)))
        if (!explicit.has(k)) captured[k] = v;
    }
    if (opts.capture) for (const [k, v] of Object.entries(captured)) vars.set(k, v);
  }
  return {
    id: req.id,
    side,
    run,
    method: r.method,
    path: r.path,
    reqHeaders: r.headers,
    reqBody: r.body,
    status: res.status,
    headers: res.headers,
    bodyText: res.bodyText,
    json: res.json,
    ms: res.ms,
    error: res.error,
    unresolved: r.unresolved,
    captured,
    probe: req.probe,
    expectStatus: req.expectStatus,
  };
}
