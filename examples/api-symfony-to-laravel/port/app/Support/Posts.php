<?php

namespace App\Support;

use App\Models\Post;
use App\Models\Tag;
use Illuminate\Support\Collection;

/** src/Repository/PostRepository.php */
final class Posts
{
    /** Published posts, newest first, optionally those with a tag. */
    public static function findLatest(int $page = 1, ?Tag $tag = null): Paginator
    {
        $q = Post::query()->with(['author', 'tags'])
            ->where('published_at', '<=', now()->format('Y-m-d H:i:s'))
            ->orderBy('published_at', 'desc');
        if (null !== $tag) {
            $q->whereHas('tags', fn ($t) => $t->whereKey($tag->id));
        }

        return (new Paginator($q))->paginate($page);
    }

    /** Posts whose title contains any search term of 2 or more characters, newest first. */
    public static function findBySearchQuery(string $query, int $limit = Paginator::PAGE_SIZE): Collection
    {
        $terms = array_unique(explode(' ', trim((string) preg_replace('/[[:space:]]+/u', ' ', $query))));
        $terms = array_filter($terms, fn (string $t) => mb_strlen($t) >= 2);
        if (! $terms) {
            return collect();
        }
        $q = Post::query()->with(['author', 'tags']);
        foreach (array_values($terms) as $term) {
            $q->orWhere('title', 'like', '%'.$term.'%');
        }

        return $q->orderBy('published_at', 'desc')->limit($limit)->get();
    }
}
