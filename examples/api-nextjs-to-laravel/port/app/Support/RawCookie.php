<?php

namespace App\Support;

use Symfony\Component\HttpFoundation\Cookie;

/**
 * A cookie written exactly as given. Symfony's Cookie always adds `Max-Age` next to `Expires` and lower-cases the attribute
 * names; the original (Next.js `cookies().set`) writes `Path=/; Expires=...; Secure; HttpOnly; SameSite=lax` and no Max-Age,
 * and the Set-Cookie comparison counts Max-Age as an attribute.
 */
final class RawCookie extends Cookie
{
    private string $line;

    public static function line(string $line): self
    {
        $name = substr($line, 0, (int) strpos($line, '='));
        $c = new self($name, null);
        $c->line = $line;

        return $c;
    }

    public function __toString(): string
    {
        return $this->line;
    }
}
