<?php

namespace App\Support;

use App\Models\Team;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * Rows as the original's Drizzle queries return them, serialised by `Response.json`: camelCase keys in schema order, `timestamp`
 * columns (no time zone, read as UTC) as ISO strings with milliseconds and `Z`.
 */
final class Json
{
    public static function time(?string $t): ?string
    {
        if ($t === null) {
            return null;
        }
        $d = new \DateTimeImmutable($t, new \DateTimeZone('UTC'));

        return $d->format('Y-m-d\TH:i:s.v\Z');
    }

    public static function user(?User $u): ?array
    {
        if (! $u) {
            return null;
        }
        $r = DB::table('users')->where('id', $u->id)->first();

        return [
            'id' => (int) $r->id,
            'name' => $r->name,
            'email' => $r->email,
            'passwordHash' => $r->password_hash,
            'role' => $r->role,
            'createdAt' => self::time($r->created_at),
            'updatedAt' => self::time($r->updated_at),
            'deletedAt' => self::time($r->deleted_at),
        ];
    }

    /** getTeamForUser(): the team of the user's first membership, with every member and a slice of each member's user. */
    public static function teamFor(?User $u): ?array
    {
        if (! $u) {
            return null;
        }
        $teamId = DB::table('team_members')->where('user_id', $u->id)->orderBy('id')->value('team_id');
        $t = $teamId === null ? null : DB::table('teams')->where('id', $teamId)->first();
        if (! $t) {
            return null;
        }
        $members = DB::table('team_members')->where('team_id', $t->id)->orderBy('id')->get()->map(function ($m) {
            $usr = DB::table('users')->where('id', $m->user_id)->first();

            return [
                'id' => (int) $m->id,
                'userId' => (int) $m->user_id,
                'teamId' => (int) $m->team_id,
                'role' => $m->role,
                'joinedAt' => self::time($m->joined_at),
                'user' => $usr ? ['id' => (int) $usr->id, 'name' => $usr->name, 'email' => $usr->email] : null,
            ];
        })->all();

        return [
            'id' => (int) $t->id,
            'name' => $t->name,
            'createdAt' => self::time($t->created_at),
            'updatedAt' => self::time($t->updated_at),
            'stripeCustomerId' => $t->stripe_customer_id,
            'stripeSubscriptionId' => $t->stripe_subscription_id,
            'stripeProductId' => $t->stripe_product_id,
            'planName' => $t->plan_name,
            'subscriptionStatus' => $t->subscription_status,
            'teamMembers' => $members,
        ];
    }

    /** getActivityLogs(): the user's last ten rows, newest first. */
    public static function activity(User $u): array
    {
        return DB::table('activity_logs')->leftJoin('users', 'activity_logs.user_id', '=', 'users.id')
            ->where('activity_logs.user_id', $u->id)->orderByDesc('activity_logs.timestamp')->limit(10)
            ->get(['activity_logs.id', 'activity_logs.action', 'activity_logs.timestamp', 'activity_logs.ip_address', 'users.name'])
            ->map(fn ($r) => [
                'id' => (int) $r->id, 'action' => $r->action, 'timestamp' => self::time($r->timestamp),
                'ipAddress' => $r->ip_address, 'userName' => $r->name,
            ])->all();
    }
}
