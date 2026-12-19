<?php

namespace App\Http\Middleware;

use App\Support\CacheControl;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Outermost: a route handler (`/api/...`) and a response marked by Untyped (the middleware's redirects, an empty 500) leave
 * without the `Cache-Control: no-cache, private` Symfony adds to every response, as the original's do (see CacheControl).
 */
class NextCacheControl
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $none = $response->headers->has(CacheControl::NONE_MARK);
        $response->headers->remove(CacheControl::NONE_MARK);
        if ($none || $request->is('api', 'api/*')) {
            $response->headers->remove('Cache-Control');
        }

        return $response;
    }
}
