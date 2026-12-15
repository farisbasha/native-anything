import type { SinkEvent } from '../types.js';

export interface WireRequest {
  method: string;
  /** Path and query, resolved. */
  path: string;
  headers: Record<string, string>;
  body?: string;
}

export interface WireResponse {
  status: number;
  headers: Record<string, string>;
  bodyText: string;
  json?: unknown;
  ms: number;
  error?: string;
}

/** Sends one request without following redirects. Never throws: a failure is `status: 0` with `error`. */
export async function send(baseUrl: string, req: WireRequest, timeoutMs: number): Promise<WireResponse> {
  const t0 = Date.now();
  try {
    const url = new URL(req.path.startsWith('/') ? req.path : `/${req.path}`, `${baseUrl}/`);
    const init: RequestInit = {
      method: req.method,
      headers: req.headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    };
    if (req.body !== undefined && req.method !== 'GET' && req.method !== 'HEAD') init.body = req.body;
    const res = await fetch(url, init);
    const bodyText = await res.text();
    const headers: Record<string, string> = {};
    res.headers.forEach((v, k) => {
      headers[k.toLowerCase()] = v;
    });
    return {
      status: res.status,
      headers,
      bodyText,
      json: parseJson(bodyText, headers['content-type']),
      ms: Date.now() - t0,
    };
  } catch (e) {
    const err =
      e instanceof Error
        ? e.cause instanceof Error
          ? `${e.message}: ${e.cause.message}`
          : e.message
        : String(e);
    return { status: 0, headers: {}, bodyText: '', ms: Date.now() - t0, error: err };
  }
}

/** JSON when the content type says so, or when the text parses as a JSON object/array. */
export function parseJson(text: string, contentType?: string): unknown {
  if (!text) return undefined;
  const looksJson = /json/i.test(contentType ?? '') || /^\s*[[{]/.test(text);
  if (!looksJson) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export type { SinkEvent };
