<?php

namespace App\Events;

use App\Models\Comment;

/** src/Event/CommentCreatedEvent.php */
final class CommentCreated
{
    public function __construct(public Comment $comment)
    {
    }
}
