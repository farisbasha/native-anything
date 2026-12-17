<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Table `teams` of the original's Drizzle schema (lib/db/schema.ts). The database writes its own defaults (`now()`): no Eloquent timestamps. */
class Team extends Model
{
    protected $table = 'teams';

    public $timestamps = false;

    protected $guarded = [];
}
