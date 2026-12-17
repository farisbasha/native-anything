<?php

namespace App\Security;

use App\Models\User;
use App\Support\Context;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\Response;

/**
 * The original's firewall "main" (config/packages/security.yaml): form login, remember-me, logout. The authenticated user is
 * kept in the session under `_security_main` together with the password hash it was authenticated with, and is refreshed on
 * every request: when the password changed, the user is signed out (Symfony's refreshUser and isEqualTo).
 */
final class Security
{
    public const SESSION_KEY = '_security_main';
    public const TARGET_PATH = '_security.main.target_path';
    public const LAST_USERNAME = '_security.last_username';
    public const LAST_ERROR = '_security.last_error';
    public const REMEMBER_COOKIE = 'REMEMBERME';
    private const REMEMBER_LIFETIME = 604800;

    private static bool $loaded = false;
    private static ?User $user = null;
    private static bool $remembered = false;
    /** @var array<int, callable(Response): void> */
    private static array $responseHooks = [];

    /** The signed-in user. `$track` is false for the controller-side lookup that Symfony does without marking the session used. */
    public static function user(bool $track = true): ?User
    {
        if ($track) {
            Context::get()->sessionUsed = true;
        }
        if (self::$loaded) {
            return self::$user;
        }
        self::$loaded = true;
        $request = request();
        $token = $request->hasSession() ? $request->session()->get(self::SESSION_KEY) : null;
        if (is_array($token)) {
            $user = User::find($token['id'] ?? 0);
            if ($user && hash_equals((string) $user->password, (string) ($token['password'] ?? ''))) {
                self::$user = $user;
                self::$remembered = (bool) ($token['remembered'] ?? false);

                return $user;
            }
            // the user changed (password, deleted): the token is no longer valid
            $request->session()->forget(self::SESSION_KEY);
        }
        if ($cookie = $request->cookies->get(self::REMEMBER_COOKIE)) {
            $user = self::checkRememberMe($cookie);
            if ($user) {
                $request->session()->migrate(true);
                $request->session()->put(self::SESSION_KEY, ['id' => $user->id, 'password' => $user->password, 'remembered' => true]);
                self::$user = $user;
                self::$remembered = true;
            } else {
                self::onResponse(fn (Response $r) => self::clearRememberMe($r));
            }
        }

        return self::$user;
    }

    public static function isRemembered(): bool
    {
        self::user();

        return self::$remembered;
    }

    public static function login(Request $request, User $user, bool $remember, Response $response): void
    {
        $request->session()->migrate(true);
        $request->session()->put(self::SESSION_KEY, ['id' => $user->id, 'password' => $user->password, 'remembered' => false]);
        self::$user = $user;
        self::$loaded = true;
        self::$remembered = false;
        if ($remember) {
            $expires = time() + self::REMEMBER_LIFETIME;
            $value = implode(':', [base64_encode($user->username), $expires, self::signature($user, $expires)]);
            $response->headers->setCookie(new Cookie(self::REMEMBER_COOKIE, $value, $expires, '/', null, false, true, false, null));
        } else {
            self::clearRememberMe($response);
        }
    }

    public static function logout(Request $request, Response $response): void
    {
        $request->session()->invalidate();
        self::$user = null;
        self::$loaded = true;
        self::clearRememberMe($response);
    }

    public static function clearRememberMe(Response $response): void
    {
        $response->headers->clearCookie(self::REMEMBER_COOKIE, '/', null, false, true, null);
    }

    public static function onResponse(callable $hook): void
    {
        self::$responseHooks[] = $hook;
    }

    public static function finish(Response $response): void
    {
        foreach (self::$responseHooks as $hook) {
            $hook($response);
        }
        self::$responseHooks = [];
    }

    /** The URL the user wanted before the sign-in page, saved for safe, non-XHR requests (Symfony: ExceptionListener). */
    public static function saveTargetPath(Request $request, string $url): void
    {
        $request->session()->put(self::TARGET_PATH, $url);
    }

    private static function signature(User $user, int $expires): string
    {
        return hash_hmac('sha256', implode(':', [User::class, $user->username, $expires, $user->password]), config('demo.secret'));
    }

    private static function checkRememberMe(string $cookie): ?User
    {
        $parts = explode(':', $cookie);
        if (3 !== count($parts) || (int) $parts[1] < time()) {
            return null;
        }
        $user = User::where('username', base64_decode($parts[0]))->first();

        return $user && hash_equals(self::signature($user, (int) $parts[1]), $parts[2]) ? $user : null;
    }

    /** Symfony's `is_granted()`: roles with the hierarchy, IS_AUTHENTICATED*, and the post voter for a Post subject. */
    public static function isGranted(string $attribute, mixed $subject = null): bool
    {
        $user = self::user();
        if ('IS_AUTHENTICATED' === $attribute || 'IS_AUTHENTICATED_REMEMBERED' === $attribute) {
            return null !== $user;
        }
        if ('IS_AUTHENTICATED_FULLY' === $attribute) {
            return null !== $user && ! self::$remembered;
        }
        if (str_starts_with($attribute, 'ROLE_')) {
            return null !== $user && $user->hasRole($attribute);
        }

        return null !== $user && \Illuminate\Support\Facades\Gate::forUser($user)->allows($attribute, $subject);
    }
}
