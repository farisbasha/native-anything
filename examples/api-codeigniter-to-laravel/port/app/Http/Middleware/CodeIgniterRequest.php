<?php

namespace App\Http\Middleware;

use App\Ci\Ci;
use App\Ci\CiResponse;
use App\Ci\Security;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The only (global) middleware: what CodeIgniter does before routing (URI parsing, the CSRF check and cookie, even for a
 * path that does not exist), and the response sent through PHP's own headers (CiResponse).
 */
final class CodeIgniterRequest
{
    public function handle(Request $request, Closure $next): Response
    {
        Ci::get()->parseUri($request->getPathInfo());
        if ($refused = Security::verify()) {
            return $refused;
        }

        return CiResponse::from($next($request));
    }
}
