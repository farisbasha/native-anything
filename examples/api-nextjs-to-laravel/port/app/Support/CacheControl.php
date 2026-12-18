<?php

namespace App\Support;

/**
 * The `Cache-Control` the original's answers carry, from Next.js's own code (15.6.0-canary.59):
 * - a server action answer: `no-cache, no-store, max-age=0, must-revalidate` (`app-render/action-handler.ts`, "ensure we avoid
 *   caching server actions unexpectedly");
 * - a dynamic render, which is what an action's redirect to a page of the application becomes: `private, no-cache, no-store,
 *   max-age=0, must-revalidate` (`lib/cache-control.ts`, `revalidate === 0`);
 * - a route handler (`app/api`) or the middleware: none, unless the code sets one (it does not here).
 *
 * Symfony's header bag adds `no-cache, private` to a response that sets none and appends `, private` to a value without
 * `public`, `private` or `s-maxage` (`ResponseHeaderBag::computeCacheControlValue`). So "none" is a removal (NextCacheControl,
 * outermost), and the action value without `private` is sent by the response itself (ActionResponse, ActionJsonResponse).
 */
final class CacheControl
{
    public const ACTION = 'no-cache, no-store, max-age=0, must-revalidate';

    public const DYNAMIC = 'private, no-cache, no-store, max-age=0, must-revalidate';

    /** Marks a response that must leave without Cache-Control (read and removed by NextCacheControl). */
    public const NONE_MARK = 'X-Rwa-No-Cache-Control';

    /** Send `Cache-Control: <ACTION>` as is: called by the action responses after the bag's own headers went out. */
    public static function sendAction(): void
    {
        if (! headers_sent()) {
            header('Cache-Control: '.self::ACTION, true);
        }
    }
}
