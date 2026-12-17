<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Table `users` of the original's Drizzle schema (lib/db/schema.ts). The database writes its own defaults (`now()`): no Eloquent timestamps. */
class User extends Model
{
    protected $table = 'users';

    public $timestamps = false;

    protected $guarded = [];
}
