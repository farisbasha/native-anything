<?php

namespace App\Support;

use Illuminate\Http\Response;

/**
 * Responses the original sends without a Content-Type: an empty 500, a middleware redirect (its body is the target URL),
 * a route-handler redirect (empty body). Symfony's Response::prepare() and PHP's `default_mimetype` both add
 * `text/html; charset=UTF-8` to such a response; the header named here tells NoContentType to take it off again.
 */
final class Untyped
{
    public const MARK = 'X-Rwa-No-Content-Type';

    public static function make(string $body, int $status, array $headers = []): Response
    {
        return new Response($body, $status, $headers + [self::MARK => '1', CacheControl::NONE_MARK => '1']);
    }

    /** A server action's redirect to another site: no Content-Type, and the action's Cache-Control (CacheControl::ACTION). */
    public static function action(string $body, int $status, array $headers = []): ActionResponse
    {
        return new ActionResponse($body, $status, $headers + [self::MARK => '1']);
    }

    /** NextResponse.redirect() in middleware.ts: 307, the absolute URL as the body. */
    public static function middlewareRedirect(string $url): Response
    {
        return self::make($url, 307, ['Location' => $url]);
    }

    /** NextResponse.redirect() in a route handler: 307, empty body. */
    public static function handlerRedirect(string $url): Response
    {
        return self::make('', 307, ['Location' => $url]);
    }

    public static function error(): Response
    {
        return self::make('', 500);
    }
}
