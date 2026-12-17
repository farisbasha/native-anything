<?php

namespace App\Http\Middleware;

use App\Support\Jwt;
use App\Support\Session;
use Closure;
use Illuminate\Http\Request;
use App\Support\Untyped;
use Symfony\Component\HttpFoundation\Response;

/**
 * The original's middleware.ts, on every path but /api (its matcher): /dashboard without a `session` cookie goes to /sign-in
 * (307, absolute URL), and a GET with a cookie re-signs it for one more day; a cookie that does not verify is deleted (and a
 * /dashboard request sent to /sign-in).
 */
class NextMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        // `NextResponse.redirect(new URL('/sign-in', request.url))` in middleware: the URL is on the request's own origin, and
        // Next.js sends a redirect to the same origin as a relative path (location and body `/sign-in`). Bound with `-H 127.0.0.1`
        // (this Mac) Next.js names `localhost` instead, another origin, and the redirect stays absolute: not how the proof runs it.
        $origin = '';
        $protected = str_starts_with('/'.ltrim($request->path(), '/'), '/dashboard');
        $cookie = $request->cookies->get(Session::COOKIE);
        if ($protected && $cookie === null) {
            return Untyped::middlewareRedirect($origin.'/sign-in');
        }
        if ($cookie === null || $request->method() !== 'GET') {
            return $next($request);
        }
        $parsed = Jwt::verify((string) $cookie, Session::secret());
        if ($parsed === null) {
            if ($protected) {
                // the original deletes the cookie on the response it then throws away: the redirect carries no Set-Cookie
                return Untyped::middlewareRedirect($origin.'/sign-in');
            }

            return Session::clear($next($request));
        }
        $response = $next($request);
        $now = time();
        $exp = $now + 86400;
        $token = Jwt::sign(array_merge($parsed, ['expires' => Session::iso($exp), 'iat' => $now, 'exp' => $exp]), Session::secret());
        $response->headers->setCookie(\App\Support\RawCookie::line(Session::cookie($token, $exp)));

        return $response;
    }
}
