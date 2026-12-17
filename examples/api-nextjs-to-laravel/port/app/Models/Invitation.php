<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Table `invitations` of the original's Drizzle schema (lib/db/schema.ts). The database writes its own defaults (`now()`): no Eloquent timestamps. */
class Invitation extends Model
{
    protected $table = 'invitations';

    public $timestamps = false;

    protected $guarded = [];
}
