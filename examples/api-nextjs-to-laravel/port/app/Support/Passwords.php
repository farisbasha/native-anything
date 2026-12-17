<?php

namespace App\Support;

/**
 * bcrypt as the original's `bcryptjs` writes it: `$2b$`, cost 10. PHP's `password_hash` writes `$2y$` (the same algorithm), and
 * Laravel's `Hash::check` with verification on refuses `$2b$` (`password_get_info` reports `unknown`), so plain
 * `password_verify` reads the stored hashes and new hashes keep the `$2b$` prefix the Node application can read back.
 */
final class Passwords
{
    public static function hash(string $plain): string
    {
        return '$2b$'.substr(password_hash($plain, PASSWORD_BCRYPT, ['cost' => 10]), 4);
    }

    public static function check(string $plain, string $hash): bool
    {
        return password_verify($plain, $hash);
    }
}
