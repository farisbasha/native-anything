<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Table `team_members` of the original's Drizzle schema (lib/db/schema.ts). The database writes its own defaults (`now()`): no Eloquent timestamps. */
class TeamMember extends Model
{
    protected $table = 'team_members';

    public $timestamps = false;

    protected $guarded = [];
}
