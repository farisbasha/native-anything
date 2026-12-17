<?php

namespace App\Http\Middleware;

use App\Support\Context;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Session\Store;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\Response;

/**
 * Sessions with the original's (PHP native session) behaviour, which Laravel's StartSession does not have:
 * - the cookie is PHPSESSID, "path=/; httponly; samesite=lax", no expiry;
 * - a session is only stored, and the cookie only sent, when the request wrote something to it; visitors who never log in,
 *   never fail a sign-in and never hit a protected page get no cookie at all;
 * - the cookie is sent again only when the id changes (sign-in, sign-out), not on every response;
 * - an id the server does not know is replaced by a new one (strict mode);
 * - no CSRF token is put in every session (Laravel's Store::start() does).
 */
class SymfonySession
{
    public function handle(Request $request, Closure $next): Response
    {
        $handler = app('session')->driver()->getHandler();
        $store = new class('PHPSESSID', $handler) extends Store {
            public function start(): bool
            {
                $this->loadSession();

                return $this->started = true;
            }
        };
        $cookie = $request->cookies->get('PHPSESSID');
        Context::get()->hasPreviousSession = is_string($cookie) && '' !== $cookie;
        $known = false;
        if (Context::get()->hasPreviousSession && $store->isValidId($cookie) && '' !== (string) $handler->read($cookie)) {
            $store->setId($cookie);
            $known = true;
        } else {
            $store->setId(null);
        }
        $store->start();
        $firstId = $store->getId();
        $before = $store->all();
        $request->setLaravelSession($store);
        app()->instance('session.store', $store);

        $response = $next($request);

        $changed = $store->all() != $before || $store->getId() !== $firstId;
        if ($changed) {
            $store->save();
            if (! $known || $store->getId() !== $firstId) {
                $response->headers->setCookie(new Cookie('PHPSESSID', $store->getId(), 0, '/', null, false, true, false, 'lax'));
            }
        }

        return $response;
    }
}
