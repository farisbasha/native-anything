<?php

namespace App\Policies;

use App\Models\Post;
use App\Models\User;

/** src/Security/PostVoter.php: only the author of a post may show it in the admin, edit it or delete it. */
class PostPolicy
{
    public function show(User $user, Post $post): bool
    {
        return $this->isAuthor($user, $post);
    }

    public function edit(User $user, Post $post): bool
    {
        return $this->isAuthor($user, $post);
    }

    public function delete(User $user, Post $post): bool
    {
        return $this->isAuthor($user, $post);
    }

    private function isAuthor(User $user, Post $post): bool
    {
        return $user->id === $post->author_id;
    }
}
