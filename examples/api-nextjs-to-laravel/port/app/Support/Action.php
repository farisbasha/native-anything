<?php

namespace App\Support;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

/**
 * How a server action answers the React component that called it (resources/js/lib/action.ts): the action's return value as
 * JSON, or a redirect the component follows. Same protocol as the original's actions, so the components are reused unchanged:
 * a redirect is 303 with `x-action-redirect: <target>;push` and the body `null`, not a `Location` the browser would follow.
 */
final class Action
{
    /** `Response.json(value)`. Symfony's JsonResponse turns `null` into `{}`: the body is encoded here instead. */
    public static function json(mixed $value, int $status = 200): JsonResponse
    {
        return ActionJsonResponse::fromJsonString(json_encode($value, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), $status);
    }

    /**
     * `Response.json(value)` outside an action (a route handler, or Next.js's CSRF abort before the action handler runs): the
     * same body, and no Cache-Control (marked for NextCacheControl).
     */
    public static function plainJson(mixed $value, int $status = 200): JsonResponse
    {
        $r = JsonResponse::fromJsonString(json_encode($value, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), $status);
        $r->headers->set(CacheControl::NONE_MARK, '1');

        return $r;
    }

    public static function state(mixed $value): JsonResponse
    {
        return self::json($value);
    }

    public static function redirect(string $target): \Symfony\Component\HttpFoundation\Response
    {
        // to another site (Stripe Checkout) Next.js renders no page: 303, the header, an empty body and no type
        if (preg_match('#^https?://#', $target)) {
            return Untyped::action('', 303, ['x-action-redirect' => $target.';push']);
        }

        // a redirect inside the application renders the target page: Next.js's dynamic-render Cache-Control (CacheControl::DYNAMIC)
        return new Response('null', 303, [
            'Content-Type' => 'application/json',
            'x-action-redirect' => $target.';push',
            'Cache-Control' => CacheControl::DYNAMIC,
        ]);
    }

    /** The user's team id (getUserWithTeam): the first membership row. */
    public static function teamIdOf(int $userId): ?int
    {
        $id = \App\Models\TeamMember::query()->where('user_id', $userId)->orderBy('id')->value('team_id');

        return $id === null ? null : (int) $id;
    }
}
