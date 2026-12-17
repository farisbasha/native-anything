<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * The original's session (lib/auth/session.ts + getUser in lib/db/queries.ts): a JWT in the cookie `session`, one day,
 * `Secure; HttpOnly; SameSite=lax`, written with `Expires` and no `Max-Age` (Symfony's Cookie class always adds Max-Age,
 * so the header is written by hand).
 */
final class Session
{
    public const COOKIE = 'session';

    public static function secret(): string
    {
        return (string) env('AUTH_SECRET', '');
    }

    /** A signed token for the user, expiring one day from now (`expires` claim and `exp`). */
    public static function token(int $userId, ?string $expiresIso = null, ?int $now = null): array
    {
        $now ??= time();
        $expiresAt = $now + 86400;
        $payload = [
            'user' => ['id' => $userId],
            'expires' => $expiresIso ?? self::iso($expiresAt),
            'iat' => $now,
            'exp' => $expiresAt,
        ];

        return [Jwt::sign($payload, self::secret()), $expiresAt];
    }

    /** `Set-Cookie` value that writes the session for one day. */
    public static function cookie(string $token, int $expiresAt): string
    {
        return self::COOKIE.'='.$token.'; Path=/; Expires='.gmdate('D, d M Y H:i:s', $expiresAt).' GMT; Secure; HttpOnly; SameSite=lax';
    }

    /** `Set-Cookie` value of `cookies().delete('session')`. */
    public static function deleted(): string
    {
        return self::COOKIE.'=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT';
    }

    public static function setFor(Response $response, int $userId): Response
    {
        [$token, $exp] = self::token($userId);
        $response->headers->setCookie(RawCookie::line(self::cookie($token, $exp)));

        return $response;
    }

    public static function clear(Response $response): Response
    {
        $response->headers->setCookie(RawCookie::line(self::deleted()));

        return $response;
    }

    /** The verified payload of the request's cookie, null without a cookie; throws on a cookie that does not verify. */
    public static function payload(Request $request): ?array
    {
        $value = $request->cookies->get(self::COOKIE);
        if ($value === null || $value === '') {
            return null;
        }
        $payload = Jwt::verify($value, self::secret());
        if ($payload === null) {
            throw new InvalidSession;
        }

        return $payload;
    }

    /** getUser(): the signed-in user that is not deleted, or null. A cookie that does not verify throws, as `jwtVerify` does. */
    public static function user(Request $request): ?User
    {
        $payload = self::payload($request);
        if (! $payload || ! is_array($payload['user'] ?? null) || ! is_int($payload['user']['id'] ?? null)) {
            return null;
        }
        $expires = strtotime((string) ($payload['expires'] ?? ''));
        if ($expires === false || $expires < time()) {
            return null;
        }

        return User::query()->whereKey($payload['user']['id'])->whereNull('deleted_at')->first();
    }

    public static function iso(int $t): string
    {
        return gmdate('Y-m-d\TH:i:s', $t).'.'.sprintf('%03d', (int) (microtime(true) * 1000) % 1000).'Z';
    }
}
