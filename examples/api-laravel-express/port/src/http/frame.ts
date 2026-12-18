import type { NextFunction, Request, Response } from 'express';

/**
 * Headers Laravel 9.17 and its lock file add to every answer. Rules headers.01 to headers.03 of
 * packs/laravel-to-express.
 *
 * - `Illuminate\Http\Middleware\HandleCors` (global middleware, app/Http/Kernel.php) with fruitcake/php-cors 1.2.0 and
 *   config/cors.php: paths `api/*` and `sanctum/csrf-cookie`, every origin and method, allowed headers
 *   `Content-Type, X-Requested-With, Authorization`, `max_age` 864000, `supports_credentials` true. With credentials
 *   php-cors never sends `*`: it echoes a request's `Origin` and always adds `Vary: Origin`. The `cors` package
 *   differs (no `Vary` without an `Origin`, a configurable but static origin), so this is written out.
 * - Symfony's `ResponseHeaderBag`: an answer without `Cache-Control` gets `no-cache, private`.
 */
const corsPath = (path: string) => (path.startsWith('/api/') && path.length > 5) || path === '/sanctum/csrf-cookie';

/** `CorsService::varyHeader`: append unless the exact name is already in the `", "`-separated list. */
function varyHeader(res: Response, name: string): void {
  const cur = res.getHeader('Vary');
  if (cur === undefined) res.setHeader('Vary', name);
  else if (!String(cur).split(', ').includes(name)) res.setHeader('Vary', `${String(cur)}, ${name}`);
}

/** `configureAllowedOrigin` + `configureAllowCredentials`; true when `Access-Control-Allow-Origin` was set. */
function allowedOrigin(req: Request, res: Response): boolean {
  const origin = req.headers.origin;
  if (origin !== undefined) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }
  varyHeader(res, 'Origin');
  return origin !== undefined;
}

export function laravelFrame(req: Request, res: Response, next: NextFunction): void {
  // set before the route runs, so every later answer (404, 405, 422, 500) carries it; no route sets its own
  res.setHeader('Cache-Control', 'no-cache, private');
  const path = req.path.replace(/\/+$/, '') || '/';
  if (!corsPath(path)) return next();
  if (req.method === 'OPTIONS' && req.headers['access-control-request-method'] !== undefined) {
    // `handlePreflightRequest`: 204, then HandleCors' own `varyHeader('Access-Control-Request-Method')`
    if (allowedOrigin(req, res)) {
      varyHeader(res, 'Access-Control-Request-Method');
      res.setHeader('Access-Control-Allow-Methods', String(req.headers['access-control-request-method']).toUpperCase());
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Requested-With, Authorization');
      res.setHeader('Access-Control-Max-Age', '864000');
    }
    varyHeader(res, 'Access-Control-Request-Method');
    res.status(204).end();
    return;
  }
  // `addActualRequestHeaders`, after `varyHeader('Access-Control-Request-Method')` for any other OPTIONS
  if (req.method === 'OPTIONS') varyHeader(res, 'Access-Control-Request-Method');
  allowedOrigin(req, res);
  next();
}

/**
 * Laravel's `JsonResponse` sends `application/json` without a charset. Express's `res.json` cannot: `res.set` and
 * `res.type` look the charset up for `application/json`, and `res.send` adds `charset=utf-8` to any string body. So
 * this middleware gives each response a `json` that sets the header itself and sends the bytes. Rule headers.03.
 */
export function laravelJson(_req: Request, res: Response, next: NextFunction): void {
  res.json = function json(this: Response, body: unknown) {
    this.setHeader('Content-Type', 'application/json');
    return this.send(Buffer.from(JSON.stringify(body)));
  } as Response['json'];
  next();
}
