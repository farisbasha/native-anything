<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** src/Entity/Tag.php */
class Tag extends Model
{
    protected $table = 'symfony_demo_tag';
    public $timestamps = false;
    protected $guarded = [];
}
