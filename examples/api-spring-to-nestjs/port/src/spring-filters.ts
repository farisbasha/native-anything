import type { NextFunction, Request, Response } from 'express';

/**
 * Spring Security 5's default HeaderWriterFilter (the original's WebSecurityConfig keeps `http.headers()` as it is).
 * It sits before CorsFilter in the chain and writes on every response of it: CORS refusals, preflights, the entry
 * point's 401, 403 and the Boot error page included; HSTS only on HTTPS. Spring writes at commit and leaves a header
 * the application set; no handler of the original sets one of these, so writing them first gives the same answers.
 * helmet does not fit: its X-XSS-Protection is always `0`, Spring 5 writes `1; mode=block`, and it has no
 * Cache-Control writer. Rule headers.01 of packs/spring-to-nestjs.
 */
export function springSecurityHeaders(_req: Request, res: Response, next: NextFunction): void {
  // CacheControlHeadersWriter
  res.setHeader('Cache-Control', 'no-cache, no-store, max-age=0, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  // XContentTypeOptionsHeaderWriter, XXssProtectionHeaderWriter, XFrameOptionsHeaderWriter
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
}

// CORS as the original configures it (WebSecurityConfig.corsConfigurationSource) and as Spring Security's CorsFilter
// applies it (DefaultCorsProcessor, Spring 5.3). Nest's `enableCors` (the `cors` package) differs: it adds `Vary` only
// for a dynamic origin and answers every preflight. Rule headers.02.
const CORS_METHODS = ['HEAD', 'GET', 'POST', 'PUT', 'DELETE', 'PATCH'];
const CORS_HEADERS = ['Authorization', 'Cache-Control', 'Content-Type'];
// HttpMethod.resolve: anything else is null, which no configuration allows
const KNOWN_METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'TRACE'];

/** CorsUtils.isCorsRequest's test: scheme, host and port of Origin equal those of the request. */
function sameOrigin(req: Request, origin: string): boolean {
  let u: URL;
  try {
    u = new URL(origin);
  } catch {
    return false;
  }
  if (u.protocol !== 'http:') return false;
  const host = req.headers.host ?? '';
  const i = host.lastIndexOf(':');
  const [h, p] = i > 0 ? [host.slice(0, i), host.slice(i + 1)] : [host, '80'];
  return u.hostname === h && (u.port || '80') === p;
}

/** DefaultCorsProcessor.rejectRequest: 403 with a plain body and no content type. */
function reject(res: Response): void {
  res.statusCode = 403;
  res.removeHeader('Content-Type');
  res.end('Invalid CORS request');
}

export function springCors(req: Request, res: Response, next: NextFunction): void {
  res.appendHeader('Vary', 'Origin');
  res.appendHeader('Vary', 'Access-Control-Request-Method');
  res.appendHeader('Vary', 'Access-Control-Request-Headers');
  const origin = req.headers.origin;
  if (origin === undefined || sameOrigin(req, origin)) return next();
  const acrm = req.headers['access-control-request-method'];
  const preflight = req.method === 'OPTIONS' && acrm !== undefined;
  if (origin.trim() === '') return reject(res);
  const method = preflight ? String(acrm) : req.method;
  if (!KNOWN_METHODS.includes(method) || !CORS_METHODS.includes(method)) return reject(res);
  let allowed: string[] = [];
  if (preflight) {
    const requested = String(req.headers['access-control-request-headers'] ?? '')
      .split(',')
      .map((h) => h.trim())
      .filter((h) => h !== '');
    allowed = requested.filter((rh) => CORS_HEADERS.some((ah) => ah.toLowerCase() === rh.toLowerCase()));
    if (requested.length > 0 && allowed.length === 0) return reject(res);
  }
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (!preflight) return next();
  res.setHeader('Access-Control-Allow-Methods', CORS_METHODS.join(','));
  if (allowed.length > 0) res.setHeader('Access-Control-Allow-Headers', allowed.join(', '));
  res.statusCode = 200;
  res.end();
}
