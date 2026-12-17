<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Next.js's CSRF rule for server actions: a POST whose `Origin` names another host than `Host` is refused (400, empty body).
 * No `Origin` passes, as in Next.js. Laravel's token CSRF is not used: the original sets no CSRF cookie and its forms carry no token.
 */
class SameOrigin
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->isMethod('POST') && ($origin = $request->headers->get('origin')) !== null) {
            $host = parse_url($origin, PHP_URL_HOST);
            $port = parse_url($origin, PHP_URL_PORT);
            $originHost = $host === null ? null : ($port ? "$host:$port" : $host);
            if ($originHost !== $request->headers->get('host')) {
                return new Response('', 400);
            }
        }

        return $next($request);
    }
}
