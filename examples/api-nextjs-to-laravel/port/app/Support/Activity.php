<?php

namespace App\Support;

use App\Models\ActivityLog;

/** logActivity() of the original: nothing without a team; the address is always '' (the original never passes one). */
final class Activity
{
    public static function log(?int $teamId, int $userId, string $type): void
    {
        if ($teamId === null) {
            return;
        }
        ActivityLog::query()->insert(['team_id' => $teamId, 'user_id' => $userId, 'action' => $type, 'ip_address' => '']);
    }
}
