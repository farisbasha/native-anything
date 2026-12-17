<?php

namespace App\Support;

/**
 * What the original reads from Symfony's request and kernel state during one request: the matched route (null on a routing
 * error), its parameters, whether the request came with a session cookie, and whether the security token was read
 * (Symfony then marks the response private, see CacheHeaders).
 */
final class Context
{
    public ?string $route = null;
    /** @var array<string, string> */
    public array $routeParams = [];
    public bool $hasPreviousSession = false;
    public bool $firewallRan = false;
    public bool $sessionUsed = false;
    /** The controller method that handled the main request, for the "Show code" panel. */
    /** False when the original fails before its controller runs (routing, logout check, Live Component listener): no source. */
    public bool $controllerRan = true;
    public string $view = '';

    public static function get(): self
    {
        return app(self::class);
    }
}
