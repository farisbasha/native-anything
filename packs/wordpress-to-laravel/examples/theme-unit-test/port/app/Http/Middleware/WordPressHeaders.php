<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The caching headers WordPress sends, on every answer of the site.
 * - WordPress sends no Cache-Control on a page, a feed, a sitemap or a redirect; Symfony's header bag (Laravel's responses are
 *   Symfony responses) adds "no-cache, private" to every response without one, so it is removed here (rule http.01).
 * - nocache_headers() on a 404, on a redirect WordPress guessed from a 404 and on every answer about a password-protected post:
 *   the controller marks those requests (attribute wp.nocache), this middleware writes the two headers (http.02).
 * Registered as the only global middleware: no session, no cookie (http.03). GPL-2.0-or-later, see LICENSE.
 */
class WordPressHeaders
{
    public const NOCACHE = 'no-cache, must-revalidate, max-age=0, no-store, private';

    /** wp_get_nocache_headers(): a date long past, so every cache treats the answer as expired. */
    public const EXPIRES = 'Wed, 11 Jan 1984 05:00:00 GMT';

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        if ($request->attributes->get('wp.nocache')) {
            $response->headers->set('Expires', self::EXPIRES);
            $response->headers->set('Cache-Control', self::NOCACHE);
        } else {
            $response->headers->remove('Cache-Control');
        }

        return $response;
    }
}
