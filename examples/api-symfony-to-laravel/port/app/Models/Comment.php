<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** src/Entity/Comment.php */
class Comment extends Model
{
    protected $table = 'symfony_demo_comment';
    public $timestamps = false;
    protected $guarded = [];
    protected $casts = ['published_at' => 'immutable_datetime'];

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function post(): BelongsTo
    {
        return $this->belongsTo(Post::class, 'post_id');
    }

    /** The original's IsTrue constraint (comment.is_spam): a comment with an "@" is refused. */
    public function isLegitComment(): bool
    {
        return ! str_contains((string) $this->content, '@');
    }
}
