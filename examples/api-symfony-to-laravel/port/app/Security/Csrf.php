<?php

namespace App\Security;

use App\Support\Context;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * CSRF protection as the original configures it (config/packages/csrf.yaml):
 * - forms ("submit"), the sign-in ("authenticate") and the sign-out ("logout") use Symfony's stateless same-origin check: the
 *   page carries the literal value "csrf-token"; a request is accepted when its Origin, Referer or Sec-Fetch-Site says it comes
 *   from this site, or when the browser script double-submitted a random token in a "csrf-token_<token>" cookie;
 * - the delete form ("delete") uses a token kept in the session, written differently on every render.
 * Ported from symfony/security-csrf SameOriginCsrfTokenManager; the strategy that validated is remembered in the session.
 */
final class Csrf
{
    public const COOKIE = 'csrf-token';
    public const STATELESS = ['submit', 'authenticate', 'logout'];
    private const MIN_LENGTH = 24;

    public static function token(string $id): string
    {
        if (in_array($id, self::STATELESS, true)) {
            return self::COOKIE;
        }
        $session = request()->session();
        Context::get()->sessionUsed = true;
        $key = "_csrf/{$id}";
        if (! $session->has($key)) {
            $session->put($key, rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '='));
        }
        // a different string on every render (BREACH): random key, token XOR key
        $value = $session->get($key);
        $pad = random_bytes(strlen($value));

        return self::b64(random_bytes(9)).'.'.self::b64($pad).'.'.self::b64($pad ^ $value);
    }

    public static function isValid(string $id, ?string $value, ?Request $request = null): bool
    {
        $request ??= request();
        $value = (string) $value;
        if (! in_array($id, self::STATELESS, true)) {
            Context::get()->sessionUsed = true;
            $stored = $request->hasSession() ? $request->session()->get("_csrf/{$id}") : null;
            $parts = explode('.', $value);
            if (null === $stored || 3 !== count($parts)) {
                return false;
            }
            $pad = self::unb64($parts[1]);
            $xored = self::unb64($parts[2]);

            return strlen($pad) === strlen($xored) && hash_equals($stored, $pad ^ $xored);
        }

        if (strlen($value) < self::MIN_LENGTH && self::COOKIE !== $value) {
            return false;
        }
        $origin = self::validOrigin($request);
        if (false === $origin) {
            return false;
        }
        $double = self::validDoubleSubmit($request, $value);
        if (false === $double) {
            return false;
        }
        if (null === $origin && null === $double) {
            return false;
        }
        $session = Context::get()->hasPreviousSession && $request->hasSession() ? $request->session() : null;
        $previous = (int) $session?->get(self::COOKIE);
        $shift = $request->isMethodSafe() ? 8 : 0;
        if ($previous) {
            if (! $origin && (1 & ($previous >> $shift))) {
                return false;
            }
            if (! $double && (2 & ($previous >> $shift))) {
                return false;
            }
        }
        $strategy = $origin && $double ? 3 : ($origin ? 1 : 2);
        if (1 & $strategy) {
            $previous |= 1 | (1 << 8);
        }
        $request->attributes->set(self::COOKIE, ($strategy << $shift) | $previous);

        return true;
    }

    /** After the response is built (Symfony: kernel.response): drop the double-submit cookies, remember the strategy. */
    public static function onResponse(Request $request, Response $response): void
    {
        if (! $request->attributes->has(self::COOKIE)) {
            return;
        }
        foreach ($request->cookies->all() as $name => $v) {
            if (self::COOKIE === $v && str_starts_with($name, self::COOKIE.'_')) {
                $response->headers->clearCookie($name, '/', null, false, false, 'strict');
            }
        }
        if ($request->hasSession() && ($request->session()->all() || Context::get()->hasPreviousSession)) {
            $request->session()->put(self::COOKIE, $request->attributes->get(self::COOKIE));
        }
    }

    private static function validOrigin(Request $request): ?bool
    {
        if (null !== $site = $request->headers->get('Sec-Fetch-Site')) {
            return 'same-origin' === $site;
        }
        $target = $request->getSchemeAndHttpHost().'/';
        $source = 'null';
        foreach (['Origin', 'Referer'] as $h) {
            if (! $request->headers->has($h)) {
                continue;
            }
            $source = (string) $request->headers->get($h);
            if (str_starts_with($source.'/', $target)) {
                return true;
            }
        }

        return 'null' === $source ? null : false;
    }

    private static function validDoubleSubmit(Request $request, string $token): ?bool
    {
        if (self::COOKIE === $token) {
            return null;
        }
        if (($request->cookies->all()[self::COOKIE.'_'.$token] ?? null) !== self::COOKIE) {
            return null;
        }

        return true;
    }

    private static function b64(string $s): string
    {
        return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
    }

    private static function unb64(string $s): string
    {
        return (string) base64_decode(strtr($s, '-_', '+/'), false);
    }
}
