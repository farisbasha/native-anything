<?php

namespace App\Support;

/**
 * HS256 JSON Web Tokens, the format of the original's `session` cookie (lib/auth/session.ts, `jose` SignJWT).
 * Same secret, same claims: a cookie issued by one application is accepted by the other.
 */
final class Jwt
{
    public static function sign(array $payload, string $secret): string
    {
        $header = self::b64(json_encode(['alg' => 'HS256'], JSON_UNESCAPED_SLASHES));
        $body = self::b64(json_encode($payload, JSON_UNESCAPED_SLASHES));
        $sig = self::b64(hash_hmac('sha256', "$header.$body", $secret, true));

        return "$header.$body.$sig";
    }

    /** The payload, or null when the token is malformed, wrongly signed or past `exp`. */
    public static function verify(string $token, string $secret): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }
        [$h, $b, $s] = $parts;
        $header = json_decode(self::unb64($h), true);
        if (! is_array($header) || ($header['alg'] ?? null) !== 'HS256') {
            return null;
        }
        if (! hash_equals(self::b64(hash_hmac('sha256', "$h.$b", $secret, true)), $s)) {
            return null;
        }
        $payload = json_decode(self::unb64($b), true);
        if (! is_array($payload)) {
            return null;
        }
        if (isset($payload['exp']) && is_numeric($payload['exp']) && $payload['exp'] <= time()) {
            return null;
        }

        return $payload;
    }

    private static function b64(string $s): string
    {
        return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
    }

    private static function unb64(string $s): string
    {
        return (string) base64_decode(strtr($s, '-_', '+/'), true);
    }
}
