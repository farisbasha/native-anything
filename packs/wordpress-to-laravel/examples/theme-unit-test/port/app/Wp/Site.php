<?php

namespace App\Wp;

/**
 * Indexes over the export: what each kind of WordPress address lists, in the order WordPress lists it. GPL-2.0-or-later, see
 * LICENSE.
 */
final class Site
{
    private static ?array $ix = null;

    public static function perPage(): int
    {
        return (int) (Content::site()['site']['options']['posts_per_page'] ?? 10);
    }

    /** Newest first; equal dates: the higher id first (WordPress orders by post_date DESC only; MySQL then returns the higher id first). */
    public static function byDateDesc(array $a, array $b): int
    {
        return [$b['date'], $b['id']] <=> [$a['date'], $a['id']];
    }

    public static function ix(): array
    {
        if (self::$ix !== null) {
            return self::$ix;
        }
        $s = Content::site();
        $published = array_values(array_filter($s['posts'], fn ($p) => $p['status'] === 'publish' && $p['path']));
        $posts = array_values(array_filter($published, fn ($p) => $p['type'] === 'post'));
        usort($posts, [self::class, 'byDateDesc']);
        $ix = [
            'byPath' => [],
            'byId' => [],
            'posts' => $posts,
            'pages' => array_values(array_filter($published, fn ($p) => $p['type'] === 'page')),
            'terms' => [],
            'termsById' => [],
            'authors' => [],
            'authorsById' => [],
            'attachments' => [],
            'comments' => [],
        ];
        foreach ($published as $p) {
            $ix['byPath'][$p['path']] = $p;
        }
        foreach ($s['posts'] as $p) {
            $ix['byId'][$p['id']] = $p;
        }
        foreach ($s['terms'] as $t) {
            $ix['terms'][$t['taxonomy'].':'.$t['slug']] = $t;
            $ix['termsById'][$t['id']] = $t;
        }
        foreach ($s['authors'] as $a) {
            $ix['authors'][$a['nicename']] = $a;
            $ix['authorsById'][$a['id']] = $a;
        }
        foreach ($s['attachments'] as $a) {
            $ix['attachments'][$a['id']] = $a;
        }
        foreach ($s['comments'] as $c) {
            $ix['comments'][$c['post']][] = $c;
        }

        return self::$ix = $ix;
    }

    public static function post(int $id): ?array
    {
        return self::ix()['byId'][$id] ?? null;
    }

    public static function term(int $id): ?array
    {
        return self::ix()['termsById'][$id] ?? null;
    }

    public static function author(int $id): ?array
    {
        return self::ix()['authorsById'][$id] ?? null;
    }

    /** @return list<array> the approved comments of a post, in the export's order */
    public static function commentsOf(array $post): array
    {
        return self::ix()['comments'][$post['id']] ?? [];
    }

    /** A term and its descendants: a category archive lists the posts of its child categories too. */
    public static function termAndChildren(array $t): array
    {
        $out = [$t['id'] => true];
        $grew = true;
        while ($grew) {
            $grew = false;
            foreach (Content::site()['terms'] as $x) {
                if ($x['taxonomy'] === $t['taxonomy'] && isset($out[$x['parent']]) && ! isset($out[$x['id']])) {
                    $out[$x['id']] = true;
                    $grew = true;
                }
            }
        }

        return $out;
    }

    public static function postsOfTerm(array $t): array
    {
        $ids = self::termAndChildren($t);

        return array_values(array_filter(self::ix()['posts'], function ($p) use ($t, $ids) {
            if ($t['taxonomy'] === 'category') {
                return (bool) array_filter($p['categories'], fn ($c) => isset($ids[$c]));
            }
            if ($t['taxonomy'] === 'post_tag') {
                return (bool) array_filter($p['tags'], fn ($c) => isset($ids[$c]));
            }

            return 'post-format-'.$p['format'] === $t['slug'];
        }));
    }

    public static function postsOfAuthor(array $a): array
    {
        return array_values(array_filter(self::ix()['posts'], fn ($p) => $p['author'] === $a['id']));
    }

    public static function postsOfDate(string $y, ?string $m = null, ?string $d = null): array
    {
        $prefix = implode('-', array_filter([$y, $m, $d], fn ($x) => $x !== null && $x !== ''));

        return array_values(array_filter(self::ix()['posts'], fn ($p) => str_starts_with($p['date'], $prefix)));
    }

    /** One page of a listing: WordPress's `paged`, 1-based; null when the page does not exist (404). */
    public static function pageOf(array $list, int $paged, ?int $per = null): ?array
    {
        $per ??= self::perPage();
        $total = max(1, (int) ceil(count($list) / $per));
        if ($paged < 1 || ($paged > $total && ! ($paged === 1 && count($list) === 0))) {
            return null;
        }

        return ['items' => array_slice($list, ($paged - 1) * $per, $per), 'total' => $total];
    }
}
