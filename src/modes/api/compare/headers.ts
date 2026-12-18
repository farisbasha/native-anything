/**
 * Which response headers are behaviour, and how each is put in a canonical form before OLD and NEW are compared.
 *
 * The rule: a response header is compared when a standard client acts on it. A browser, an HTTP cache or an HTTP
 * client library does something different when it changes (where it navigates, which media type it parses, whether a
 * cross-origin caller may read the answer, how long a cache keeps it, which cookie it stores and for how long, which
 * protections the page gets). Headers that only describe the server or the transfer (Date, Server, X-Powered-By,
 * Content-Length, Transfer-Encoding, Connection, request ids) are not behaviour and are not compared.
 *
 * Canonical forms only remove what carries no behaviour: the order of the items of a comma-separated list, the case of
 * tokens that are case-insensitive by their RFC, an absolute date that only matters relative to the response's own
 * `Date`. They never widen what counts as equal beyond that.
 *
 * Deterministic and generic: nothing here knows an application or a framework. A config adds more headers with
 * `normalise.headers` (compared as text); it cannot remove one of these. Judge code: docs/policies/judge-changes.md.
 */

export type HeaderFamily = 'auth' | 'cache' | 'cors' | 'media' | 'navigation' | 'negotiation' | 'security';

export interface BehaviourHeader {
  name: string;
  family: HeaderFamily;
  /** Canonical value; `undefined` input means the header is absent. Returns '' for absent. */
  canon: (value: string, res: HeaderContext) => string;
  /** One line for the docs: what a client does with it. */
  why: string;
}

export interface HeaderContext {
  /** The reference for absolute dates: the response's own `Date` header, or, when it sent none, the time the harness
   * received it (`referenceDate`). Absent only for exchanges recorded before the receive time was kept. */
  date?: string;
}

/**
 * The reference an absolute date of a response is measured from: its `Date` header when it has a valid one, else the
 * time the harness received the response (RFC 9110 8.6.2: a recipient with a clock takes its receipt time for a missing
 * `Date`). Both carry whole seconds, so the same lifetime reads the same whatever the side sent (issue 612).
 */
export function referenceDate(headers: Record<string, string>, receivedAt?: number): string | undefined {
  const own = headers.date;
  if (own && Number.isFinite(Date.parse(own))) return own;
  if (receivedAt !== undefined && Number.isFinite(receivedAt)) return new Date(receivedAt).toUTCString();
  return own;
}

const trim = (v: string) => v.trim();

/** Splits a comma-separated header on commas outside double quotes. */
export function splitList(v: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (const ch of v) {
    if (ch === '"') q = !q;
    if (ch === ',' && !q) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

/** A comma-separated set of tokens: order and duplicates carry no behaviour; `fold` gives the case of the RFC. */
const tokenSet =
  (fold: (s: string) => string) =>
  (v: string): string =>
    [...new Set(splitList(v).map(fold))].sort().join(', ');
const lowerSet = tokenSet((s) => s.toLowerCase());
const upperSet = tokenSet((s) => s.toUpperCase());

/** `Cache-Control`: directive names are case-insensitive, their order carries no behaviour, values are kept. */
export function canonCacheControl(v: string): string {
  return [
    ...new Set(
      splitList(v).map((d) => {
        const i = d.indexOf('=');
        if (i < 0) return d.toLowerCase();
        return `${d.slice(0, i).trim().toLowerCase()}=${d
          .slice(i + 1)
          .trim()
          .replace(/^"(.*)"$/, '$1')}`;
      }),
    ),
  ]
    .sort()
    .join(', ');
}

/**
 * An absolute date header (`Expires`, `Retry-After` as a date) as its distance from the response's reference date
 * (`referenceDate`: its `Date`, else the time it was received), in whole minutes: the absolute time changes on every run,
 * the lifetime it gives is behaviour. A value that is not a date (RFC 9111: an invalid `Expires` means "already
 * expired") or not after the reference is `expired`. Without any reference (an exchange recorded before receive times
 * were kept) only `date` is kept.
 */
export function canonRelativeDate(v: string, res: HeaderContext): string {
  const t = Date.parse(v);
  if (!Number.isFinite(t)) return 'expired';
  const d = res.date ? Date.parse(res.date) : Number.NaN;
  if (!Number.isFinite(d)) return 'date';
  const s = Math.round((t - d) / 1000);
  if (s <= 0) return 'expired';
  return `date:+${Math.round(s / 60)}min`;
}

/** `Retry-After`: delay seconds as written, an HTTP date relative to the response's `Date`. */
const canonRetryAfter = (v: string, res: HeaderContext) =>
  /^\s*\d+\s*$/.test(v) ? v.trim() : canonRelativeDate(v, res);

/** CSP: a nonce changes on every response; the directives and every other source are kept as sent. */
const canonCsp = (v: string) =>
  v
    .split(';')
    .map((d) =>
      d
        .trim()
        .replace(/\s+/g, ' ')
        .replace(/'nonce-[^']*'/g, "'nonce-<masked>'"),
    )
    .filter(Boolean)
    .join('; ');

/**
 * The behaviour headers, compared on every response by default. `content-type`'s media type and `set-cookie` are
 * compared by their own checks (response.ts, cookies.ts); `content-type` parameters are compared here.
 */
export const BEHAVIOUR_HEADERS: BehaviourHeader[] = [
  // where the client goes, how it authenticates
  {
    name: 'location',
    family: 'navigation',
    canon: trim,
    why: 'the client follows it (redirects, created resources)',
  },
  { name: 'refresh', family: 'navigation', canon: trim, why: 'a browser navigates after the delay' },
  { name: 'www-authenticate', family: 'auth', canon: trim, why: 'the challenge a client answers to log in' },
  // what the body is and how it is handled
  {
    name: 'content-disposition',
    family: 'media',
    canon: trim,
    why: 'a browser shows the body or saves it under this file name',
  },
  { name: 'content-language', family: 'media', canon: lowerSet, why: 'the language a client presents' },
  // what the server accepts
  {
    name: 'allow',
    family: 'negotiation',
    canon: upperSet,
    why: 'the methods a client may use (405 answers)',
  },
  { name: 'accept', family: 'negotiation', canon: lowerSet, why: 'the media types a 415 answer accepts' },
  { name: 'accept-patch', family: 'negotiation', canon: lowerSet, why: 'the media types PATCH accepts' },
  { name: 'accept-post', family: 'negotiation', canon: lowerSet, why: 'the media types POST accepts' },
  {
    name: 'accept-ranges',
    family: 'negotiation',
    canon: lowerSet,
    why: 'whether a client may ask for ranges',
  },
  { name: 'retry-after', family: 'negotiation', canon: canonRetryAfter, why: 'when a client may try again' },
  // who may read the answer from another origin
  ...[
    ['access-control-allow-origin', trim],
    ['access-control-allow-credentials', (v: string) => v.trim().toLowerCase()],
    ['access-control-allow-methods', upperSet],
    ['access-control-allow-headers', lowerSet],
    ['access-control-expose-headers', lowerSet],
    ['access-control-max-age', trim],
    ['access-control-allow-private-network', (v: string) => v.trim().toLowerCase()],
  ].map(([name, canon]) => ({
    name: name as string,
    family: 'cors' as const,
    canon: canon as (v: string) => string,
    why: 'a browser lets a cross-origin page read the answer, or not',
  })),
  // what caches do with it
  {
    name: 'cache-control',
    family: 'cache',
    canon: canonCacheControl,
    why: 'whether and how long caches keep it',
  },
  {
    name: 'expires',
    family: 'cache',
    canon: canonRelativeDate,
    why: 'how long caches keep it (without max-age)',
  },
  { name: 'pragma', family: 'cache', canon: lowerSet, why: 'HTTP/1.0 caches: no-cache' },
  { name: 'vary', family: 'cache', canon: lowerSet, why: 'which request headers select a cached answer' },
  // what a browser protects
  ...[
    ['strict-transport-security', (v: string) => lowerSet(v.replace(/;/g, ','))],
    ['content-security-policy', canonCsp],
    ['content-security-policy-report-only', canonCsp],
    ['x-content-type-options', (v: string) => v.trim().toLowerCase()],
    ['x-frame-options', (v: string) => v.trim().toLowerCase()],
    ['referrer-policy', lowerSet],
    ['permissions-policy', trim],
    ['cross-origin-opener-policy', (v: string) => v.trim().toLowerCase()],
    ['cross-origin-embedder-policy', (v: string) => v.trim().toLowerCase()],
    ['cross-origin-resource-policy', (v: string) => v.trim().toLowerCase()],
  ].map(([name, canon]) => ({
    name: name as string,
    family: 'security' as const,
    canon: canon as (v: string) => string,
    why: 'a browser applies this protection to the page or the resource',
  })),
];

export const BEHAVIOUR_BY_NAME = new Map(BEHAVIOUR_HEADERS.map((h) => [h.name, h]));

/**
 * Not compared, and why. Listed so a reader (and a test) can see every common header was decided, not forgotten.
 * A config may still add any of them to `normalise.headers`.
 */
export const NOT_BEHAVIOUR: Record<string, string> = {
  date: 'the time of the response: changes on every run',
  server: 'names the server software, no client acts on it',
  'x-powered-by': 'names the framework, no client acts on it',
  'content-length': 'the body is compared itself',
  'transfer-encoding': 'how the bytes travel, not what they mean',
  connection: 'hop-by-hop, set by the server and proxies',
  'keep-alive': 'hop-by-hop, set by the server and proxies',
  'content-encoding': 'the client decodes it before the body is compared',
  etag: 'a validator whose value each framework computes its own way; send a conditional request to test the behaviour',
  'last-modified': 'a validator; its value is a time that changes per run',
  age: 'set by caches on the way',
  via: 'set by proxies on the way',
  'x-request-id': 'a request id: different on every request',
  'x-correlation-id': 'a request id: different on every request',
  traceparent: 'a trace id: different on every request',
  'server-timing': 'timings: different on every request',
  'x-response-time': 'timings: different on every request',
  'x-runtime': 'timings: different on every request',
  'x-xss-protection': 'current browsers ignore it',
};

/** A parsed `Content-Type`: media type and parameters (names lower case). */
export function parseContentType(v: string): { type: string; params: Map<string, string> } {
  const [t, ...ps] = v.split(';');
  const params = new Map<string, string>();
  for (const p of ps) {
    const i = p.indexOf('=');
    if (i < 0) continue;
    params.set(
      p.slice(0, i).trim().toLowerCase(),
      p
        .slice(i + 1)
        .trim()
        .replace(/^"(.*)"$/, '$1'),
    );
  }
  return { type: t.trim().toLowerCase(), params };
}

/**
 * The parameters of a `Content-Type`, canonical: `boundary` is dropped (random per response, the one truly volatile
 * parameter), `charset` is lower case (charset names are case-insensitive, RFC 2978), the order of the parameters is
 * not kept. Any other parameter and value is kept as sent: `application/json; charset=utf-8` and `application/json`
 * differ (a client that reads the charset decodes by it).
 */
export function contentTypeParams(v: string): string {
  const { params } = parseContentType(v);
  const out: string[] = [];
  for (const [k, val] of [...params].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (k === 'boundary') continue;
    if (k === 'charset') {
      out.push(`charset=${val.toLowerCase()}`);
    } else out.push(`${k}=${val}`);
  }
  return out.join('; ');
}

/** Severity of a difference: a lost CORS or browser protection header is medium, the rest low. */
export const severityOf = (family: HeaderFamily | undefined): 'low' | 'medium' =>
  family === 'cors' || family === 'security' ? 'medium' : 'low';
