<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Next.js's CSRF rule for server actions: a POST whose `Origin` names another host than `Host` is aborted. Next.js 15.6 answers
 * 500 with a Flight error row and no action result, which the proof reads as the value `null`; the port answers 500, JSON `null`.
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
                // aborted before the action handler sets its Cache-Control: the original sends none here
                return \App\Support\Action::plainJson(null, 500);
            }
        }

        return $next($request);
    }
}
