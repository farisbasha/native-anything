<?php

namespace App\Http\Middleware;

use App\Support\Untyped;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Outermost: removes the Content-Type that preparing the response added to a response marked by Untyped. */
class NoContentType
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        if ($response->headers->has(Untyped::MARK)) {
            $response->headers->remove(Untyped::MARK);
            $response->headers->remove('Content-Type');
        }

        return $response;
    }
}
