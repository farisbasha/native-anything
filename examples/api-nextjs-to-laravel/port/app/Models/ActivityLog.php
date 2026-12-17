<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Table `activity_logs` of the original's Drizzle schema (lib/db/schema.ts). The database writes its own defaults (`now()`): no Eloquent timestamps. */
class ActivityLog extends Model
{
    protected $table = 'activity_logs';

    public $timestamps = false;

    protected $guarded = [];
}
