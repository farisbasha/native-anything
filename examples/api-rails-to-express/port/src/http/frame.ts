import { randomBytes } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * The headers the original's stack adds around the controllers (Rails 8.0.3, Rack 3, rack-cors 3.0, Doorkeeper, the
 * original's config). Which ones an answer gets depends on how far into the stack it was made: each writer says so with
 * `answeredBy`, and `railsFrame` applies the layers when the headers go out (the moment a Rack middleware would see the
 * response). Rules headers.01 to headers.06 of packs/rails-to-express.
 *
 * - `rendered`: a controller's (or Doorkeeper's) `render`: default headers, `Vary: Accept`, Rack::ETag.
 * - `head`: an `ActionDispatch::Response` without `render` (`head`, Doorkeeper's `response_body =`): default headers,
 *   Rack::ETag.
 * - `exception`: ShowExceptions + PublicExceptions (routing 404, parse errors, 500), outside both.
 */
export type Kind = 'rendered' | 'head' | 'exception';

export function answeredBy(res: Response, kind: Kind): void {
  res.locals.railsKind = kind;
}

/** `config.action_dispatch.default_headers` of Rails 8.0, set on every `ActionDispatch::Response`. */
const DEFAULT_HEADERS: [string, string][] = [
  ['X-Frame-Options', 'SAMEORIGIN'],
  ['X-XSS-Protection', '0'],
  ['X-Content-Type-Options', 'nosniff'],
  ['X-Permitted-Cross-Domain-Policies', 'none'],
  ['Referrer-Policy', 'strict-origin-when-cross-origin'],
];

/** `ActionDispatch::Http::MimeNegotiation::BROWSER_LIKE_ACCEPTS` */
const BROWSER_LIKE_ACCEPTS = /,\s*\*\/\*|\*\/\*\s*,/;

/** config/initializers/cors.rb: `origins "*"`, resources `/api/*` and `/oauth/*`, methods get post put delete destroy. */
const corsResource = (path: string) => path.startsWith('/api/') || path.startsWith('/oauth/');
const CORS_METHODS = ['get', 'post', 'put', 'delete', 'destroy'];
const CORS_HEADERS: [string, string][] = [
  ['Access-Control-Allow-Origin', '*'],
  ['Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, DESTROY'],
  ['Access-Control-Expose-Headers', ''],
  ['Access-Control-Max-Age', '7200'],
];

function applyLayers(req: Request, res: Response, path: string): void {
  const kind: Kind = res.locals.railsKind ?? 'exception';
  if (kind !== 'exception') {
    if (kind === 'rendered') {
      // AbstractController::Rendering#_set_vary_header + MimeNegotiation#should_apply_vary_header?
      const accept = String(req.headers.accept ?? '');
      const formatParam = 'format' in (req.query ?? {}) || (path.split('/').pop() ?? '').includes('.');
      if (res.getHeader('Vary') === undefined && !formatParam && accept !== '' && !BROWSER_LIKE_ACCEPTS.test(accept)) {
        res.setHeader('Vary', 'Accept');
      }
    }
    // Rack::ETag: a 200 or 201 with a body gets `max-age=0, private, must-revalidate` (and a weak ETag, not ported),
    // anything else `no-cache`; an answer that set its own Cache-Control keeps it
    if (res.getHeader('Cache-Control') === undefined) {
      const withBody = Number(res.getHeader('Content-Length') ?? 0) > 0;
      res.setHeader('Cache-Control', (res.statusCode === 200 || res.statusCode === 201) && withBody ? 'max-age=0, private, must-revalidate' : 'no-cache');
    }
    for (const [k, v] of DEFAULT_HEADERS) if (res.getHeader(k) === undefined) res.setHeader(k, v);
  }
  // Rack::Cors after the application: its headers under the answer's own for a request with an Origin, and `Origin`
  // appended to `Vary` on a resource path whether or not the request had one
  if (corsResource(path)) {
    if (req.headers.origin !== undefined) for (const [k, v] of CORS_HEADERS) if (res.getHeader(k) === undefined) res.setHeader(k, v);
    const vary = String(res.getHeader('Vary') ?? '')
      .split(/,\s*/)
      .filter((v) => v !== '');
    if (!vary.includes('Origin')) vary.push('Origin');
    res.setHeader('Vary', vary.join(', '));
  }
}

/** rack-cors is first in the stack: a preflight is answered before the application (200, no body, no app headers). */
export function railsFrame(req: Request, res: Response, next: NextFunction): void {
  const path = req.path;
  const acrm = req.headers['access-control-request-method'];
  if (req.method === 'OPTIONS' && req.headers.origin !== undefined && acrm !== undefined) {
    if (corsResource(path) && CORS_METHODS.includes(String(acrm).toLowerCase())) {
      for (const [k, v] of CORS_HEADERS) res.setHeader(k, v);
      const asked = req.headers['access-control-request-headers'];
      if (asked !== undefined) res.setHeader('Access-Control-Allow-Headers', String(asked));
    }
    res.status(200).end();
    return;
  }
  const writeHead = res.writeHead;
  res.writeHead = function (this: Response, ...args: unknown[]) {
    applyLayers(req, res, path);
    return (writeHead as (...a: unknown[]) => Response).apply(this, args);
  } as unknown as typeof res.writeHead;
  next();
}

const opaque = (n: number) => randomBytes(n).toString('base64url');

/**
 * Doorkeeper's `resource_owner_from_credentials` (config/initializers/doorkeeper.rb) calls `warden.logout(:user)`,
 * which resets the session: the cookie store writes it back. config/initializers/session_store.rb: key
 * `_homeland_session`, `expire_after: 90 days`; Rails' cookie defaults: path `/`, HttpOnly, SameSite=Lax. The port keeps
 * no session, so the value is an opaque token that stands for an empty session.
 */
export function sessionCookie(res: Response): void {
  res.cookie('_homeland_session', opaque(48), { path: '/', expires: new Date(Date.now() + 90 * 86_400_000), httpOnly: true, sameSite: 'lax', encode: String });
}

/** ApplicationController's `before_action`: `cookies.signed[:user_id] = current_user.try(:id)`, a session cookie. */
export function userIdCookie(res: Response): void {
  res.cookie('user_id', opaque(24), { path: '/', sameSite: 'lax', encode: String });
}
