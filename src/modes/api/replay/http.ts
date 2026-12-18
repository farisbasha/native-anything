import type { SinkEvent } from '../types.js';

export interface WireRequest {
  method: string;
  /** Path and query, resolved. */
  path: string;
  headers: Record<string, string>;
  /** Text, or raw bytes (a multipart upload). */
  body?: string | Uint8Array;
}

export interface WireResponse {
  status: number;
  headers: Record<string, string>;
  bodyText: string;
  json?: unknown;
  /** Every `Set-Cookie` header, one entry each (the merged `headers['set-cookie']` is only for display). */
  setCookies?: string[];
  ms: number;
  /** When the response's status line and headers arrived (epoch ms): the reference for absolute dates of a response
   * that sends no `Date` header (compare/headers.ts `referenceDate`). */
  receivedAt?: number;
  error?: string;
}

/** Sends one request without following redirects. Never throws: a failure is `status: 0` with `error`. */
export async function send(baseUrl: string, req: WireRequest, timeoutMs: number): Promise<WireResponse> {
  const t0 = Date.now();
  try {
    // an absolute URL in `path` is sent as written (a port that lives on another host or port)
    const url = /^https?:\/\//i.test(req.path)
      ? new URL(req.path)
      : new URL(req.path.startsWith('/') ? req.path : `/${req.path}`, `${baseUrl}/`);
    const init: RequestInit = {
      method: req.method,
      headers: req.headers,
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
    };
    if (req.body !== undefined && req.method !== 'GET' && req.method !== 'HEAD')
      init.body = req.body as BodyInit;
    const res = await fetch(url, init);
    const receivedAt = Date.now();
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
      setCookies: res.headers.getSetCookie?.() ?? [],
      ms: Date.now() - t0,
      receivedAt,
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

/** Value of the cookie `name` from `Set-Cookie` headers (attributes dropped, last one wins, `Max-Age=0` deletions skipped). */
export function cookieValue(setCookies: string[] | undefined, name: string): string | undefined {
  let found: string | undefined;
  for (const line of setCookies ?? []) {
    const first = line.split(';', 1)[0] ?? '';
    const eq = first.indexOf('=');
    if (eq <= 0 || first.slice(0, eq).trim() !== name) continue;
    if (/;\s*max-age=0\b/i.test(line)) continue;
    found = first.slice(eq + 1).trim();
  }
  return found;
}

/**
 * A value read from the raw body text with a regular expression (`match:<pattern>` captures): the first capture group,
 * or the whole match when the pattern has no group. For values a page embeds in its HTML, such as a form's CSRF token.
 */
export function matchValue(text: string | undefined, pattern: string): string | undefined {
  if (!text) return undefined;
  const m = new RegExp(pattern).exec(text);
  if (!m) return undefined;
  return m.length > 1 ? m[1] : m[0];
}

/** Why a `match:` pattern cannot be used, or undefined when it can. */
export function matchPatternError(pattern: string): string | undefined {
  if (!pattern) return 'match: needs a regular expression after the colon';
  try {
    new RegExp(pattern);
  } catch (e) {
    return `match: is not a valid regular expression (${(e as Error).message})`;
  }
  return undefined;
}
