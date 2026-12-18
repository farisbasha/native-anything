<?php

namespace App\Ci;

/**
 * CI_Security's CSRF protection as the original configures it: the cookie `ip_csrf_cookie` and the field `_ip_csrf` must be
 * equal; the hash is the cookie's when it is 32 hex characters, a new random one otherwise; the cookie is sent on every
 * request that reaches this check (SameSite=Strict); a mismatch answers 403 "The action you have requested is not allowed.".
 */
final class Security
{
    public const TOKEN_NAME = '_ip_csrf';

    public const COOKIE_NAME = 'ip_csrf_cookie';

    public static function verify(): ?CiResponse
    {
        if (ip_env('CSRF_PROTECTION', 'true') !== 'true') {
            return null;
        }
        $ci = Ci::get();
        if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
            $ci->csrfHash = self::hash();
            self::setCookie($ci->csrfHash);

            return null;
        }
        $valid = isset($_POST[self::TOKEN_NAME], $_COOKIE[self::COOKIE_NAME])
            && is_string($_POST[self::TOKEN_NAME]) && is_string($_COOKIE[self::COOKIE_NAME])
            && hash_equals($_POST[self::TOKEN_NAME], $_COOKIE[self::COOKIE_NAME]);
        unset($_POST[self::TOKEN_NAME]);
        if (ip_env('CSRF_REGENERATE', 'false') === 'true') {
            unset($_COOKIE[self::COOKIE_NAME]);
        }
        $ci->csrfHash = self::hash();
        self::setCookie($ci->csrfHash);
        if ($valid !== true) {
            return CiExit::error('An Error Was Encountered', 'The action you have requested is not allowed.', 403)->response;
        }

        return null;
    }

    private static function hash(): string
    {
        $cookie = $_COOKIE[self::COOKIE_NAME] ?? null;
        if (is_string($cookie) && preg_match('#^[0-9a-f]{32}$#iS', $cookie) === 1) {
            return $cookie;
        }

        return bin2hex(random_bytes(16));
    }

    private static function setCookie(string $hash): void
    {
        $secure = ip_env_bool('COOKIE_SECURE', 'true');
        if ($secure && ! (($_SERVER['HTTPS'] ?? '') !== '' && strtolower($_SERVER['HTTPS']) !== 'off')) {
            return;
        }
        setcookie(self::COOKIE_NAME, $hash, [
            'expires' => time() + (int) ip_env('SESS_EXPIRATION', 3600),
            'path' => '/',
            'domain' => '',
            'secure' => $secure,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
    }
}
