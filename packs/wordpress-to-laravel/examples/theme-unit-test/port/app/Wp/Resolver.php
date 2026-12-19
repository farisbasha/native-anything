<?php

namespace App\Wp;

/**
 * What an address of the old WordPress site is, decided from the export alone: the same answers WordPress gave (urls.json of the
 * proof), its redirects included. A route is an array with a `kind`: redirect, single, list, feed, sitemap, robots, notfound.
 * A listing is ['kind' => home|term|author|date|search, ...]. The logic follows WordPress's rewrite rules, WP_Query and
 * redirect_canonical() as the wordpress-to-nextjs port (lib/route.ts) measured them. GPL-2.0-or-later, see LICENSE.
 */
final class Resolver
{
    private const FEEDS = ['rss2', 'rss', 'rdf', 'atom'];

    private const STOPWORDS = ['about', 'an', 'are', 'as', 'at', 'be', 'by', 'com', 'for', 'from', 'how', 'in', 'is', 'it', 'of', 'on', 'or', 'that', 'the', 'this', 'to', 'was', 'what', 'when', 'where', 'who', 'will', 'with', 'www'];

    /** Lower-case percent-encoding, as WordPress writes slugs: `%CE%B5` and `%ce%b5` are the same address. */
    public static function lowerPct(string $s): string
    {
        return preg_replace_callback('/%[0-9A-F]{2}/i', fn ($m) => strtolower($m[0]), $s);
    }

    /** The posts a listing shows, in WordPress's order. */
    public static function listOf(array $l, bool $feed = false): array
    {
        return match ($l['kind']) {
            'home' => Site::ix()['posts'],
            'term' => Site::postsOfTerm($l['term']),
            'author' => Site::postsOfAuthor($l['author']),
            'date' => Site::postsOfDate($l['y'], $l['m'] ?? null, $l['d'] ?? null),
            default => self::searchPosts($l['q'], $feed),
        };
    }

    /**
     * What one page of the blog index shows: WordPress puts the sticky posts in front of page 1 only (page 1 then has more than
     * posts_per_page posts) and leaves them in their date position on the later pages.
     */
    public static function homeItems(array $items, int $paged): array
    {
        if ($paged !== 1) {
            return $items;
        }
        $sticky = array_values(array_filter(Site::ix()['posts'], fn ($p) => $p['sticky']));

        return [...$sticky, ...array_values(array_filter($items, fn ($p) => ! $p['sticky']))];
    }

    /** MySQL's utf8mb4_unicode_ci compares without case and without accents. */
    private static function fold(string $x): string
    {
        $d = \Normalizer::normalize($x, \Normalizer::FORM_D);

        return mb_strtolower(preg_replace('/[\x{0300}-\x{036f}]/u', '', $d === false ? $x : $d));
    }

    private static function has(string $field, string $t): bool
    {
        return str_contains(self::fold($field), self::fold($t));
    }

    /**
     * WordPress's search (WP_Query::parse_search, parse_search_order) over published posts and pages, for a visitor: each term of
     * the query (quoted phrases kept, stopwords and single letters dropped) must be in the stored title, excerpt or content;
     * password-protected posts are left out; ordered by relevance, then by date. A search feed is ordered by date only.
     */
    public static function searchPosts(string $q, bool $feed = false): array
    {
        $ix = Site::ix();
        $s = str_replace(["\r", "\n"], '', $q);
        $all = [...$ix['posts'], ...$ix['pages']];
        $byDate = [Site::class, 'byDateDesc'];
        if ($s === '') {
            usort($all, $byDate);

            return $all;
        }
        preg_match_all('/".*?("|$)|((?<=[\t ",+])|^)[^\t ",+]+/', $s, $m);
        $raw = $m[0];
        $terms = [];
        foreach ($raw as $t) {
            $t = preg_match('/^".+"$/', $t) ? trim($t, "\"'") : trim($t, "\"' ");
            if ($t === '' || (strlen($t) === 1 && preg_match('/^[a-z-]$/i', $t)) || in_array(strtolower($t), self::STOPWORDS, true)) {
                continue;
            }
            $terms[] = $t;
        }
        $count = count($raw) ?: 1;
        if (! $terms || count($terms) > 9) {
            $terms = [$s];
        }
        $f = fn ($p) => $p['search'] ?? ['title' => $p['titleRaw'], 'excerpt' => '', 'content' => '', 'password' => false];
        $hits = array_values(array_filter($all, function ($p) use ($f, $terms) {
            $x = $f($p);
            if ($x['password']) {
                return false;
            }
            foreach ($terms as $t) {
                if (! (self::has($x['title'], $t) || self::has($x['excerpt'], $t) || self::has($x['content'], $t))) {
                    return false;
                }
            }

            return true;
        }));
        $rank = function ($p) use ($f, $terms, $count, $s): int {
            $x = $f($p);
            if ($count > 1) {
                $neg = (bool) preg_match('/(?:\s|^)-/', $s);
                if (! $neg && self::has($x['title'], $s)) {
                    return 1;
                }
                $inTitle = array_filter($terms, fn ($t) => self::has($x['title'], $t));
                if (count($terms) < 7 && count($inTitle) === count($terms)) {
                    return 2;
                }
                if (count($terms) < 7 && count($terms) > 1 && $inTitle) {
                    return 3;
                }
                if (! $neg && self::has($x['excerpt'], $s)) {
                    return 4;
                }
                if (! $neg && self::has($x['content'], $s)) {
                    return 5;
                }

                return 6;
            }

            return self::has($x['title'], $terms[0]) ? 0 : 1;
        };
        usort($hits, fn ($a, $b) => ($feed ? 0 : $rank($a) <=> $rank($b)) ?: Site::byDateDesc($a, $b));

        return $hits;
    }

    private static function redirect(string $location): array
    {
        return ['kind' => 'redirect', 'location' => $location];
    }

    private static function notFound(): array
    {
        return ['kind' => 'notfound'];
    }

    /** A query string's parameters as PHP reads them (`a=1&b` gives b = ''). */
    private static function params(string $q): array
    {
        $out = [];
        foreach ($q === '' ? [] : explode('&', $q) as $pair) {
            if ($pair === '') {
                continue;
            }
            [$k, $v] = array_pad(explode('=', $pair, 2), 2, '');
            $k = urldecode($k);
            if (! array_key_exists($k, $out)) {
                $out[$k] = urldecode($v);
            }
        }

        return $out;
    }

    /** Resolves an address. `$raw` is the path as requested (percent-encoding kept), `$q` its query string without "?". */
    public static function resolve(string $raw, string $q = ''): array
    {
        $s = Content::site();
        $ix = Site::ix();
        $params = self::params($q);
        $path = self::lowerPct($raw);

        // ---- query forms of the root (WordPress's ?p=, ?cat=, ... resolve and redirect to the pretty address)
        if ($path === '/' && $q !== '') {
            if (array_key_exists('p', $params) || array_key_exists('page_id', $params)) {
                $id = $params['p'] ?? $params['page_id'];
                $p = is_numeric($id) ? ($ix['byId'][(int) $id] ?? null) : null;

                return $p && $p['status'] === 'publish' && $p['path'] ? self::redirect($p['path']) + ['nocache' => (bool) $p['protected']] : self::notFound();
            }
            if (array_key_exists('cat', $params)) {
                $t = is_numeric($params['cat']) ? ($ix['termsById'][(int) $params['cat']] ?? null) : null;

                return $t ? self::redirect($t['path']) : self::notFound();
            }
            if (array_key_exists('tag', $params)) {
                $t = $ix['terms']['post_tag:'.$params['tag']] ?? null;

                return $t ? self::redirect($t['path']) : self::notFound();
            }
            if (array_key_exists('author', $params)) {
                $a = is_numeric($params['author']) ? ($ix['authorsById'][(int) $params['author']] ?? null) : null;
                if (! $a) {
                    return self::notFound();
                }

                // an author without posts keeps the query address (WordPress has nothing to canonicalise to)
                return $a['posts'] > 0 ? self::redirect($a['path']) : ['kind' => 'list', 'listing' => ['kind' => 'author', 'author' => $a], 'paged' => 1, 'base' => '/'];
            }
            if (array_key_exists('attachment_id', $params)) {
                $a = is_numeric($params['attachment_id']) ? ($ix['attachments'][(int) $params['attachment_id']] ?? null) : null;

                return $a ? self::redirect($a['url']) : self::notFound();
            }
            $m = $params['m'] ?? '';
            if ($m !== '' && preg_match('/^\d{4}(\d{2}(\d{2})?)?$/', $m)) {
                return self::redirect('/'.implode('/', array_filter([substr($m, 0, 4), substr($m, 4, 2), substr($m, 6, 2)], 'strlen')).'/');
            }
            if (array_key_exists('year', $params)) {
                $parts = [$params['year']];
                if (isset($params['monthnum'])) {
                    $parts[] = str_pad($params['monthnum'], 2, '0', STR_PAD_LEFT);
                }
                if (isset($params['day'])) {
                    $parts[] = str_pad($params['day'], 2, '0', STR_PAD_LEFT);
                }

                return self::redirect('/'.implode('/', array_filter($parts, 'strlen')).'/');
            }
            if (array_key_exists('feed', $params)) {
                $f = $params['feed'];
                if ($f === 'comments-rss2') {
                    return ['kind' => 'feed', 'feed' => ['of' => 'comments', 'post' => null, 'format' => 'rss2']];
                }

                return in_array($f, self::FEEDS, true) ? ['kind' => 'feed', 'feed' => ['of' => 'posts', 'listing' => ['kind' => 'home'], 'format' => $f]] : self::notFound();
            }
            if (array_key_exists('post_format', $params)) {
                $t = $ix['terms']['post_format:post-format-'.$params['post_format']] ?? null;

                return $t ? ['kind' => 'list', 'listing' => ['kind' => 'term', 'term' => $t], 'paged' => 1, 'base' => '/'] : self::notFound();
            }
            $paged = (int) ($params['paged'] ?? 1);
            if (array_key_exists('s', $params)) {
                return self::listRoute(['kind' => 'search', 'q' => $params['s']], $paged, '/');
            }
            if (array_key_exists('paged', $params)) {
                return self::listRoute(['kind' => 'home'], $paged, '/');
            }
        }

        // ---- fixed addresses
        if ($path === '/index.php') {
            return self::redirect('/');
        }
        if ($path === '/sitemap.xml') {
            return self::redirect('/wp-sitemap.xml');
        }
        if ($path === '/robots.txt') {
            return ['kind' => 'robots'];
        }
        if (preg_match('/^\/wp-sitemap(?:-[a-z_]+(?:-[a-z_]+)?-\d+)?\.xml$/', $path)) {
            return ['kind' => 'sitemap', 'name' => substr($path, 1)];
        }

        // ---- an address without its trailing slash: 301 to the one with it, when that one exists (a feed answers without it)
        if (! str_ends_with($path, '/')) {
            if (preg_match('/\/feed$/', $path)) {
                return self::resolve($raw.'/', $q);
            }
            $withSlash = self::resolve($raw.'/', $q);

            return $withSlash['kind'] === 'notfound' ? $withSlash : self::redirect($path.'/') + ['nocache' => ! empty($withSlash['nocache'])];
        }

        $seg = array_values(array_filter(explode('/', $path), 'strlen'));
        $n = count($seg);

        // /search/<q>/<format>/ is a search feed (WordPress's rule search/(.+)/(feed|rdf|rss|rss2|atom)/)
        if ($n === 3 && $seg[0] === 'search' && in_array($seg[2], self::FEEDS, true)) {
            return ['kind' => 'feed', 'feed' => ['of' => 'posts', 'listing' => ['kind' => 'search', 'q' => str_replace('+', ' ', rawurldecode($seg[1]))], 'format' => $seg[2]]];
        }
        // ---- feeds: <listing>/feed/[format/]
        $fi = array_search('feed', array_reverse($seg, true), true);
        if ($fi !== false && $fi >= $n - 2) {
            $format = $seg[$fi + 1] ?? 'rss2';
            if (! in_array($format, self::FEEDS, true)) {
                return self::notFound();
            }
            $before = array_slice($seg, 0, $fi);
            if ($before === ['comments']) {
                return ['kind' => 'feed', 'feed' => ['of' => 'comments', 'post' => null, 'format' => $format]];
            }
            if ($before === []) {
                return ['kind' => 'feed', 'feed' => ['of' => 'posts', 'listing' => ['kind' => 'home'], 'format' => $format]];
            }
            $inner = self::resolve('/'.implode('/', $before).'/');
            if ($inner['kind'] === 'single') {
                return ['kind' => 'feed', 'feed' => ['of' => 'comments', 'post' => $inner['post'], 'format' => $format], 'nocache' => $inner['post']['protected']];
            }
            if ($inner['kind'] === 'list') {
                return ['kind' => 'feed', 'feed' => ['of' => 'posts', 'listing' => $inner['listing'], 'format' => $format]];
            }

            return self::notFound();
        }

        // ---- pagination: <listing>/page/<n>/
        $paged = 1;
        $base = $seg;
        if ($n >= 2 && $seg[$n - 2] === 'page' && preg_match('/^\d+$/', $seg[$n - 1])) {
            $paged = (int) $seg[$n - 1];
            $base = array_slice($seg, 0, -2);
        }
        $basePath = '/'.implode('/', $base).($base ? '/' : '');
        $b = count($base);

        if ($b === 0) {
            return self::listRoute(['kind' => 'home'], $paged, '/');
        }
        if ($b === 2 && $base[0] === 'search') {
            return self::listRoute(['kind' => 'search', 'q' => str_replace('+', ' ', rawurldecode($base[1]))], $paged, $basePath);
        }
        if ($b === 2 && $base[0] === 'author') {
            $a = $ix['authors'][$base[1]] ?? null;

            return $a ? self::listRoute(['kind' => 'author', 'author' => $a], $paged, $basePath) : self::notFound();
        }
        $tax = ['category' => 'category', 'tag' => 'post_tag', 'type' => 'post_format'][$base[0]] ?? null;
        if ($tax && $b >= 2) {
            $slug = $base[$b - 1];
            $t = $ix['terms'][$tax.':'.($tax === 'post_format' ? 'post-format-'.$slug : $slug)] ?? null;
            if (! $t || $t['path'] !== $basePath) {
                return self::notFound();
            }

            return self::listRoute(['kind' => 'term', 'term' => $t], $paged, $basePath);
        }
        // dates and posts: /yyyy/[mm/[dd/[slug/[n|attachment]/]]]
        if (preg_match('/^\d{4}$/', $base[0])) {
            [$y, $m, $d, $slug, $extra] = array_pad($base, 5, null);
            if ($slug !== null) {
                $p = $ix['byPath']["/$y/$m/$d/$slug/"] ?? null;
                if (! $p || $paged !== 1) {
                    return self::notFound();
                }
                if ($extra === null) {
                    return self::single($p, 1);
                }
                if (preg_match('/^\d+$/', $extra)) {
                    $k = (int) $extra;

                    return $k >= 1 && $k <= count($p['pages']) ? self::single($p, $k) : self::notFound();
                }
                foreach ($s['attachments'] as $att) {
                    if ($att['slug'] === $extra && $att['parent'] === $p['id']) {
                        return self::redirect($att['url']);
                    }
                }

                return self::notFound();
            }
            if ($b > 3 || ($m !== null && ! preg_match('/^\d{2}$/', $m)) || ($d !== null && ! preg_match('/^\d{2}$/', $d))) {
                return self::notFound();
            }

            return self::listRoute(['kind' => 'date', 'y' => $y, 'm' => $m, 'd' => $d], $paged, $basePath);
        }
        // pages by their full path; a wrong-case address of a page answers it as is (WordPress looks pages up without case)
        $page = $ix['byPath'][$basePath] ?? null;
        if (! $page) {
            foreach ($ix['pages'] as $pg) {
                if ($pg['path'] !== null && strtolower($pg['path']) === strtolower($basePath)) {
                    $page = $pg;
                    break;
                }
            }
        }
        if ($page && $paged === 1) {
            return self::single($page, 1);
        }
        // a paginated page: /<page>/<n>/
        if ($b >= 2 && preg_match('/^\d+$/', $base[$b - 1])) {
            $pp = $ix['byPath']['/'.implode('/', array_slice($base, 0, -1)).'/'] ?? null;
            $k = (int) $base[$b - 1];
            if ($pp && $k >= 1 && $k <= count($pp['pages'])) {
                return self::single($pp, $k);
            }
        }
        // WordPress guesses a moved address by its last slug (redirect_guess_404_permalink): the query was a 404 first, so the
        // redirect keeps the 404's nocache headers
        if ($paged === 1) {
            $last = $base[$b - 1];
            foreach ([$ix['posts'], $ix['pages']] as $list) {
                foreach ($list as $g) {
                    if ($g['slug'] === $last && $g['path']) {
                        return self::redirect($g['path']) + ['nocache' => true];
                    }
                }
            }
        }

        return self::notFound();
    }

    /** A single view; everything about a password-protected post is answered with nocache_headers(). */
    private static function single(array $p, int $page): array
    {
        return ['kind' => 'single', 'post' => $p, 'page' => $page, 'nocache' => (bool) $p['protected']];
    }

    private static function listRoute(array $listing, int $paged, string $base): array
    {
        $all = self::listOf($listing);
        // a date without posts does not exist (404); a term or an author without posts answers "Nothing here" with 200
        if ($listing['kind'] === 'date' && count($all) === 0) {
            return self::notFound();
        }
        if (! Site::pageOf($all, $paged)) {
            return self::notFound();
        }

        return ['kind' => 'list', 'listing' => $listing, 'paged' => $paged, 'base' => $base];
    }
}
