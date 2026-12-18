// Planted and benign cases of the response-header comparison (src/modes/api/compare/headers.ts, response.ts,
// cookies.ts). A planted case is one realistic porting mistake in a header and must give a finding; a benign case
// changes only what carries no behaviour and must give none. test/api/compare-headers.test.ts runs them, and
// scripts/trust/api-headers-conformance.mjs writes docs/trust/comparator-api-headers.{json,md} from the same list.
// Add a case: one entry, the headers of the original's response (`old`) and of the port's (`new`).

export interface HeaderCase {
  id: string;
  what: string;
  /** Response headers of the original and of the port (lowercase names). */
  old: Record<string, string>;
  new: Record<string, string>;
  oldCookies?: string[];
  newCookies?: string[];
  status?: number;
  /** When the harness received each response (an HTTP date): the reference for absolute dates of a response without `Date`. */
  oldReceivedAt?: string;
  newReceivedAt?: string;
}

const json = { 'content-type': 'application/json; charset=utf-8' };
const D1 = 'Thu, 18 Dec 2026 10:00:00 GMT';
const D2 = 'Fri, 19 Dec 2026 11:30:07 GMT';

export const PLANTED: HeaderCase[] = [
  {
    id: 'cors-origin-dropped',
    what: 'Access-Control-Allow-Origin no longer sent (express-to-fastify cors-header-missing)',
    old: { ...json, 'access-control-allow-origin': '*' },
    new: { ...json },
  },
  {
    id: 'cors-origin-wildcard',
    what: 'a reflected origin became *',
    old: { ...json, 'access-control-allow-origin': 'https://app.example', vary: 'Origin' },
    new: { ...json, 'access-control-allow-origin': '*', vary: 'Origin' },
  },
  {
    id: 'cors-credentials-dropped',
    what: 'Access-Control-Allow-Credentials no longer sent',
    old: {
      ...json,
      'access-control-allow-origin': 'https://app.example',
      'access-control-allow-credentials': 'true',
    },
    new: { ...json, 'access-control-allow-origin': 'https://app.example' },
  },
  {
    id: 'cors-method-missing',
    what: 'a preflight no longer allows DELETE',
    old: { 'access-control-allow-methods': 'GET,HEAD,PUT,PATCH,POST,DELETE' },
    new: { 'access-control-allow-methods': 'GET,HEAD,PUT,PATCH,POST' },
    status: 204,
  },
  {
    id: 'accept-on-415-dropped',
    what: 'the 415 answer lost its Accept header (spring-to-nestjs unsupported-media-type-no-accept-header)',
    old: { ...json, accept: 'application/json' },
    new: { ...json },
    status: 415,
  },
  {
    id: 'allow-on-405-dropped',
    what: 'the 405 answer lost its Allow header',
    old: { ...json, allow: 'GET, HEAD, OPTIONS' },
    new: { ...json },
    status: 405,
  },
  {
    id: 'cache-control-public',
    what: 'a private answer became cacheable',
    old: { ...json, 'cache-control': 'no-cache, private' },
    new: { ...json, 'cache-control': 'public, max-age=60' },
  },
  {
    id: 'cache-control-dropped',
    what: 'Cache-Control no-store no longer sent',
    old: { ...json, 'cache-control': 'no-store' },
    new: { ...json },
  },
  {
    id: 'vary-origin-dropped',
    what: 'Vary: Origin no longer sent with a reflected origin',
    old: { ...json, vary: 'Origin' },
    new: { ...json },
  },
  {
    id: 'expires-lifetime',
    what: 'Expires one hour after Date became one day',
    old: { ...json, date: D1, expires: 'Thu, 18 Dec 2026 11:00:00 GMT' },
    new: { ...json, date: D1, expires: 'Fri, 19 Dec 2026 10:00:00 GMT' },
  },
  {
    id: 'charset-text',
    what: 'an HTML answer changed its charset',
    old: { 'content-type': 'text/html; charset=utf-8' },
    new: { 'content-type': 'text/html; charset=iso-8859-1' },
  },
  {
    id: 'charset-text-dropped',
    what: 'a text answer lost its charset',
    old: { 'content-type': 'text/plain; charset=utf-8' },
    new: { 'content-type': 'text/plain' },
  },
  {
    id: 'location-changed',
    what: 'a redirect goes elsewhere',
    old: { location: '/sign-in' },
    new: { location: '/login' },
    status: 302,
  },
  {
    id: 'nosniff-dropped',
    what: 'X-Content-Type-Options: nosniff no longer sent',
    old: { ...json, 'x-content-type-options': 'nosniff' },
    new: { ...json },
  },
  {
    id: 'frame-options-dropped',
    what: 'X-Frame-Options: DENY no longer sent',
    old: { ...json, 'x-frame-options': 'DENY' },
    new: { ...json },
  },
  {
    id: 'hsts-shorter',
    what: 'HSTS max-age shortened',
    old: { ...json, 'strict-transport-security': 'max-age=31536000; includeSubDomains' },
    new: { ...json, 'strict-transport-security': 'max-age=3600; includeSubDomains' },
  },
  {
    id: 'cookie-lifetime-week',
    what: 'the session cookie expires after seven days instead of one (nextjs-to-laravel A7)',
    old: { ...json, date: D1 },
    new: { ...json, date: D1 },
    oldCookies: [
      'session=abc; Path=/; Expires=Fri, 19 Dec 2026 10:00:00 GMT; HttpOnly; Secure; SameSite=Lax',
    ],
    newCookies: [
      'session=xyz; Path=/; Expires=Thu, 25 Dec 2026 10:00:00 GMT; HttpOnly; Secure; SameSite=Lax',
    ],
  },
  {
    id: 'cookie-lifetime-without-date',
    what: 'the original sends no Date (Puma); its session cookie lasts 90 days, the port\'s 7 days (issue 612)',
    old: { ...json },
    new: { ...json, date: D1 },
    oldReceivedAt: D1,
    oldCookies: ['_app_session=abc; path=/; expires=Wed, 18 Mar 2027 10:00:00 GMT; httponly; samesite=lax'],
    newCookies: ['_app_session=xyz; path=/; expires=Fri, 25 Dec 2026 10:00:00 GMT; httponly; samesite=lax'],
  },
  {
    id: 'cookie-expires-dropped',
    what: 'the session cookie lost its Expires (a session cookie instead of 90 days), the original without Date',
    old: { ...json },
    new: { ...json, date: D1 },
    oldReceivedAt: D1,
    oldCookies: ['_app_session=abc; path=/; expires=Wed, 18 Mar 2027 10:00:00 GMT; httponly; samesite=lax'],
    newCookies: ['_app_session=xyz; path=/; httponly; samesite=lax'],
  },
  {
    id: 'cookie-max-age',
    what: 'Max-Age of a cookie changed',
    old: { ...json },
    new: { ...json },
    oldCookies: ['remember=1; Max-Age=86400; Path=/'],
    newCookies: ['remember=1; Max-Age=604800; Path=/'],
  },
  {
    id: 'cookie-httponly-dropped',
    what: 'the session cookie lost HttpOnly',
    old: { ...json },
    new: { ...json },
    oldCookies: ['sid=a; Path=/; HttpOnly'],
    newCookies: ['sid=b; Path=/'],
  },
  {
    id: 'www-authenticate-dropped',
    what: 'the 401 answer lost its challenge',
    old: { ...json, 'www-authenticate': 'Token' },
    new: { ...json },
    status: 401,
  },
  {
    id: 'content-disposition-inline',
    what: 'a download became inline',
    old: { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename="export.csv"' },
    new: { 'content-type': 'text/csv', 'content-disposition': 'inline' },
  },
  {
    id: 'json-charset-dropped',
    what: 'a JSON answer lost `; charset=utf-8` (django-to-fastapi json-content-type-without-charset)',
    old: { 'content-type': 'application/json; charset=utf-8' },
    new: { 'content-type': 'application/json' },
  },
];

export const BENIGN: HeaderCase[] = [
  {
    id: 'server-identity',
    what: 'Date, Server, X-Powered-By, ETag, Content-Length and a request id differ',
    old: {
      ...json,
      date: D1,
      server: 'gunicorn',
      'x-request-id': 'a1',
      etag: 'W/"1"',
      'content-length': '10',
    },
    new: {
      ...json,
      date: D2,
      server: 'uvicorn',
      'x-powered-by': 'Express',
      'x-request-id': 'b2',
      'content-length': '11',
    },
  },
  {
    id: 'charset-case',
    what: 'charset=UTF-8 against charset=utf-8',
    old: { 'content-type': 'text/html; charset=UTF-8' },
    new: { 'content-type': 'text/html;charset=utf-8' },
  },
  {
    id: 'multipart-boundary',
    what: 'a multipart boundary differs',
    old: { 'content-type': 'multipart/form-data; boundary=abc' },
    new: { 'content-type': 'multipart/form-data; boundary=xyz' },
  },
  {
    id: 'token-order',
    what: 'the same CORS methods, Vary and Cache-Control in another order and case',
    old: {
      ...json,
      'access-control-allow-methods': 'GET,POST,DELETE',
      'access-control-allow-headers': 'Content-Type, Authorization',
      vary: 'Origin, Accept-Encoding',
      'cache-control': 'no-cache, private',
    },
    new: {
      ...json,
      'access-control-allow-methods': 'delete, get, post',
      'access-control-allow-headers': 'authorization,content-type',
      vary: 'accept-encoding, origin',
      'cache-control': 'Private, No-Cache',
    },
  },
  {
    id: 'csp-nonce',
    what: 'a CSP nonce differs',
    old: { 'content-type': 'text/html', 'content-security-policy': "script-src 'self' 'nonce-abc123'" },
    new: { 'content-type': 'text/html', 'content-security-policy': "script-src 'self' 'nonce-zzz999'" },
  },
  {
    id: 'expires-same-lifetime',
    what: 'Expires on another day, the same hour after the response Date',
    old: { ...json, date: D1, expires: 'Thu, 18 Dec 2026 11:00:00 GMT' },
    new: { ...json, date: D2, expires: 'Fri, 19 Dec 2026 12:30:07 GMT' },
  },
  {
    id: 'expires-invalid',
    what: 'Expires 0 and Expires -1 (both "already expired")',
    old: { ...json, date: D1, expires: '0' },
    new: { ...json, date: D2, expires: '-1' },
  },
  {
    id: 'cookie-same-lifetime',
    what: 'the session cookie value and absolute Expires differ, the lifetime is the same',
    old: { ...json, date: D1 },
    new: { ...json, date: D2 },
    oldCookies: ['session=abc; Path=/; Expires=Fri, 19 Dec 2026 10:00:00 GMT; HttpOnly'],
    newCookies: ['session=xyz; HttpOnly; Expires=Sat, 20 Dec 2026 11:30:07 GMT; Path=/'],
  },
  {
    id: 'cookie-same-lifetime-without-date',
    what: 'the original sends no Date (Puma), the port does; the session cookie lasts 90 days on both (issue 612)',
    old: { ...json },
    new: { ...json, date: D2 },
    oldReceivedAt: D1,
    newReceivedAt: D2,
    oldCookies: ['_app_session=abc; path=/; expires=Wed, 18 Mar 2027 10:00:00 GMT; httponly; samesite=lax'],
    newCookies: ['_app_session=xyz; path=/; expires=Thu, 19 Mar 2027 11:30:07 GMT; httponly; samesite=lax'],
  },
  {
    id: 'cookie-same-lifetime-clock-skew',
    what: 'neither side sends Date; the cookie is set 3 seconds before the harness received the answer on one side',
    old: { ...json },
    new: { ...json },
    oldReceivedAt: 'Thu, 18 Dec 2026 10:00:03 GMT',
    newReceivedAt: D2,
    oldCookies: ['_app_session=abc; path=/; expires=Wed, 18 Mar 2027 10:00:00 GMT; httponly; samesite=lax'],
    newCookies: ['_app_session=xyz; path=/; expires=Thu, 19 Mar 2027 11:30:07 GMT; httponly; samesite=lax'],
  },
  {
    id: 'retry-after-date',
    what: 'Retry-After as a date, the same delay after Date',
    old: { ...json, date: D1, 'retry-after': 'Thu, 18 Dec 2026 10:02:00 GMT' },
    new: { ...json, date: D2, 'retry-after': 'Fri, 19 Dec 2026 11:32:07 GMT' },
    status: 503,
  },
];
