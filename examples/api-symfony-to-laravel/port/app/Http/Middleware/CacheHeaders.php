<?php

namespace App\Http\Middleware;

use App\Support\Context;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Cache-Control as the original sends it. Laravel's responses are Symfony responses, so the same header bag computes the same
 * string; what has to be ported is WHEN each rule applies:
 * - `#[Cache(smaxage: 10)]` on the blog list and the RSS feed: public, s-maxage=10 (routes with the `smaxage` default);
 * - once the security token or the session was used on a request that reached the firewall, Symfony's session listener makes
 *   the response private, max-age=0, must-revalidate (and keeps s-maxage);
 * - otherwise the default "no-cache, private".
 */
class CacheHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $ctx = Context::get();
        // Symfony writes "charset=UTF-8" on pages (Response::prepare) and "charset=utf-8" on redirects (RedirectResponse)
        if (! $response->isRedirection() && 'text/html; charset=utf-8' === $response->headers->get('Content-Type')) {
            $response->headers->set('Content-Type', 'text/html; charset=UTF-8');
        }
        $smaxage = $request->route()?->defaults['smaxage'] ?? null;
        if (null !== $smaxage && $response->isSuccessful()) {
            $response->setPublic();
            $response->setSharedMaxAge((int) $smaxage);
        }
        if ($ctx->firewallRan && $ctx->sessionUsed) {
            $response->setPrivate();
            $response->setMaxAge(0);
            $response->headers->addCacheControlDirective('must-revalidate');
        }

        return $response;
    }
}
