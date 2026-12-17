<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * src/Entity/Post.php. Doctrine's OrderBy on the associations is kept on the relations: comments newest first, tags by name.
 */
class Post extends Model
{
    public const NUM_ITEMS = 10;

    protected $table = 'symfony_demo_post';
    public $timestamps = false;
    protected $guarded = [];
    protected $casts = ['published_at' => 'immutable_datetime'];

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class, 'post_id')->orderBy('published_at', 'desc');
    }

    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class, 'symfony_demo_post_tag', 'post_id', 'tag_id')->orderBy('name');
    }
}
