<?php

namespace App\Wp;

/**
 * Twenty Twenty-One's template functions the Blade views call: post_class(), the menu walker's classes, the attachment image
 * markup, the icons, the excerpt part of each post format, the widgets' lists, pagination. GPL-2.0-or-later (a port of the
 * theme's templates and of WordPress's template functions), see LICENSE.
 */
final class Theme
{
    public const FORMAT_NAMES = ['aside' => 'Asides', 'gallery' => 'Galleries', 'image' => 'Images', 'video' => 'Videos', 'quote' => 'Quotes', 'link' => 'Links', 'status' => 'Statuses', 'audio' => 'Audio', 'chat' => 'Chats'];

    private const ICONS = [
        'arrow_right' => 'm4 13v-2h12l-4-4 1-2 7 7-7 7-1-2 4-4z',
        'arrow_left' => 'M20 13v-2H8l4-4-1-2-7 7 7 7 1-2-4-4z',
        'close' => 'M12 10.9394L5.53033 4.46973L4.46967 5.53039L10.9393 12.0001L4.46967 18.4697L5.53033 19.5304L12 13.0607L18.4697 19.5304L19.5303 18.4697L13.0607 12.0001L19.5303 5.53039L18.4697 4.46973L12 10.9394Z',
        'menu' => 'M4.5 6H19.5V7.5H4.5V6ZM4.5 12H19.5V13.5H4.5V12ZM19.5 18H4.5V19.5H19.5V18Z',
        'plus' => 'M18 11.2h-5.2V6h-1.6v5.2H6v1.6h5.2V18h1.6v-5.2H18z',
        'minus' => 'M6 11h12v2H6z',
    ];

    /** The theme's UI icon (classes/class-twenty-twenty-one-svg-icons.php). */
    public static function icon(string $name, int $size = 24): string
    {
        return '<svg class="svg-icon" width="'.$size.'" height="'.$size.'" aria-hidden="true" role="img" focusable="false" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" clip-rule="evenodd" d="'.self::ICONS[$name].'" fill="currentColor"></path></svg>';
    }

    private const SOCIAL_DOMAINS = ['twitter' => ['twitter.com', 'x.com'], 'facebook' => ['facebook.com', 'fb.com'], 'github' => ['github.com'], 'instagram' => ['instagram.com'], 'linkedin' => ['linkedin.com']];

    /** The theme's svg for a social link of the footer menu, by the link's domain; '' for an unknown network. */
    public static function socialSvg(string $url): string
    {
        foreach (self::SOCIAL_DOMAINS as $name => $domains) {
            foreach ($domains as $d) {
                if (str_contains($url, $d)) {
                    $svg = file_get_contents(resource_path("icons/social-$name.svg"));

                    return str_replace('<svg ', '<svg class="svg-icon" width="24" height="24" aria-hidden="true" role="img" focusable="false" ', trim($svg));
                }
            }
        }

        return '';
    }

    /** HTML attributes from an array, in its order, escaped; null values left out. */
    public static function attrs(array $a): string
    {
        $out = [];
        foreach ($a as $k => $v) {
            if ($v !== null) {
                $out[] = $k.'="'.self::e((string) $v).'"';
            }
        }

        return implode(' ', $out);
    }

    public static function e(?string $s): string
    {
        return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /** post_class() for this theme. */
    public static function postClass(array $p, bool $home = false): string
    {
        $c = ["post-{$p['id']}", $p['type'], "type-{$p['type']}", "status-{$p['status']}"];
        if ($p['type'] === 'post') {
            $c[] = "format-{$p['format']}";
        }
        if ($p['protected']) {
            $c[] = 'post-password-required';
        }
        if ($p['featured'] && ! $p['protected']) {
            $c[] = 'has-post-thumbnail';
        }
        if ($p['sticky'] && $home) {
            $c[] = 'sticky';
        }
        $c[] = 'hentry';
        foreach ($p['categories'] as $id) {
            $c[] = 'category-'.(Site::term($id)['slug'] ?? '');
        }
        foreach ($p['tags'] as $id) {
            $c[] = 'tag-'.(Site::term($id)['slug'] ?? '');
        }
        if ($p['type'] === 'post' && $p['format'] !== 'standard') {
            $c[] = "post_format-post-format-{$p['format']}";
        }
        $c[] = 'entry';

        return implode(' ', $c);
    }

    /** The excerpt a listing shows for a post (template-parts/excerpt/excerpt-<format>.php). */
    public static function listingContent(array $post): string
    {
        $b = $post['blocks'] ?: [];
        $excerpt = $post['excerpt'];

        return match ($post['format']) {
            'aside', 'status' => $post['teaser'],
            'gallery' => ($b['core/gallery:1'] ?? '').$excerpt,
            'image' => ($post['featured'] ? '' : ($b['core/image:1'] ?? '')).$excerpt,
            'link' => $b['core/paragraph:1'] ?? $post['teaser'],
            'quote' => $b['core/quote:1'] ?? $b['core/pullquote:1'] ?? $excerpt,
            'chat' => $b['core/paragraph:2'] ?? $excerpt,
            'audio' => ($b['core/audio:1'] ?? $b['core/embed:1'] ?? $b['core-embed/*:1'] ?? '').$excerpt,
            'video' => ($b['core/video:1'] ?? $b['core/embed:1'] ?? $b['core-embed/*:1'] ?? '').$excerpt,
            default => $excerpt,
        };
    }

    /**
     * The image of an attachment at a registered size, as wp_get_attachment_image() writes it with the theme's attribute filter:
     * srcset (this size first, then the registered sizes of the same ratio up to 2048 px, then the full image), sizes, and the
     * theme's inline style from the full image. `$first`: WordPress's loading optimisation for the first image of the page.
     */
    public static function attachmentImage(array $att, string $size, string $class, bool $first = false, bool $lazy = true): string
    {
        $meta = $att['meta'] ?: [];
        $dir = substr($att['url'], 0, strrpos($att['url'], '/') + 1);
        $sz = $meta['sizes'][$size] ?? null;
        $src = $sz ? $dir.$sz['file'] : $att['url'];
        $width = $sz['width'] ?? $meta['width'] ?? null;
        $height = $sz['height'] ?? $meta['height'] ?? null;
        $fw = $meta['width'] ?? 0;
        $fh = $meta['height'] ?? 0;
        $ratio = $width && $height ? $width / $height : 0;
        $same = fn ($w, $h) => abs($w / $h - $ratio) < 0.01;
        $cands = [];
        if ($width) {
            $cands[] = [$src, $width];
        }
        foreach ($meta['sizes'] ?? [] as $x) {
            if ($x['width'] <= 2048 && $same($x['width'], $x['height'])) {
                $cands[] = [$dir.$x['file'], $x['width']];
            }
        }
        if ($fw && $fw <= 2048 && $same($fw, $fh)) {
            $cands[] = [$att['url'], $fw];
        }
        $uniq = [];
        foreach ($cands as [$f, $w]) {
            $uniq[$f] ??= $w;
        }
        $srcset = count($uniq) > 1 ? implode(', ', array_map(fn ($f, $w) => "$f {$w}w", array_keys($uniq), $uniq)) : null;
        $style = $fw && $fh ? 'width:100%;height:'.(round(10000 * $fh / $fw) / 100).'%;max-width:'.$fw.'px;' : null;
        $a = [];
        if ($width) {
            $a[] = 'width="'.$width.'"';
        }
        if ($height) {
            $a[] = 'height="'.$height.'"';
        }
        $a[] = 'src="'.self::e($src).'"';
        $a[] = 'class="'.$class.'"';
        $a[] = 'alt="'.self::e($att['alt']).'"';
        if (! $first && $lazy) {
            $a[] = 'loading="lazy"';
        }
        $a[] = 'decoding="async"';
        if ($first) {
            $a[] = 'fetchpriority="high"';
        }
        if ($srcset) {
            $a[] = 'srcset="'.self::e($srcset).'"';
            if ($width) {
                $a[] = 'sizes="(max-width: '.$width.'px) 100vw, '.$width.'px"';
            }
        }
        if ($style) {
            $a[] = 'style="'.$style.'"';
        }

        return '<img '.implode(' ', $a).'>';
    }

    /**
     * The classes WordPress gives each menu item for the page being shown (_wp_menu_item_classes_by_context()): the current item,
     * its menu ancestors and parents, and the items of the page's ancestors. The menus of this site hold pages only.
     *
     * @return array<int, list<string>>
     */
    public static function menuClasses(array $items, ?array $current): array
    {
        $out = [];
        foreach ($items as $i) {
            $out[$i['id']] = ['menu-item', "menu-item-type-{$i['type']}", "menu-item-object-{$i['object']}", ...$i['classes']];
        }
        if (! $current) {
            return $out;
        }
        $byId = array_column($items, null, 'id');
        $ancestorItems = [];
        $parentItems = [];
        $parentObjects = [];
        foreach ($items as $it) {
            if ($it['type'] === 'post_type' && $it['objectId'] === $current['id']) {
                $out[$it['id']][] = 'current-menu-item';
                for ($a = $it['parent']; $a && ! isset($ancestorItems[$a]); $a = $byId[$a]['parent'] ?? 0) {
                    $ancestorItems[$a] = true;
                }
                if ($it['object'] === 'page') {
                    array_push($out[$it['id']], 'page_item', "page-item-{$it['objectId']}", 'current_page_item');
                }
                $parentItems[$it['parent']] = true;
                $parentObjects[$it['postParent'] ?? 0] = true;
            }
        }
        $pageAncestors = [];
        for ($p = $current['parent']; $p; $p = Site::post($p)['parent'] ?? 0) {
            $pageAncestors[$p] = true;
        }
        foreach ($items as $it) {
            $c = &$out[$it['id']];
            if ($it['type'] === 'post_type' && isset($pageAncestors[$it['objectId']]) && $it['objectId'] !== $current['id']) {
                $c[] = "current-{$current['type']}-ancestor";
            }
            if (isset($ancestorItems[$it['id']])) {
                $c[] = 'current-menu-ancestor';
            }
            if (isset($parentItems[$it['id']])) {
                $c[] = 'current-menu-parent';
            }
            if ($it['objectId'] && isset($parentObjects[$it['objectId']])) {
                $c[] = "current-{$it['object']}-parent";
            }
            if ($it['type'] === 'post_type' && $it['object'] === 'page') {
                if (in_array('current-menu-parent', $c, true)) {
                    $c[] = 'current_page_parent';
                }
                if (in_array('current-menu-ancestor', $c, true)) {
                    $c[] = 'current_page_ancestor';
                }
            }
            unset($c);
        }

        return $out;
    }

    /** The items of the menu at a location, in menu order, or [] when none is set. */
    public static function menu(string $location): array
    {
        $s = Content::site();
        $id = $s['menus']['locations'][$location] ?? null;
        foreach ($s['menus']['menus'] as $m) {
            if ($m['id'] === $id) {
                $items = $m['items'];
                usort($items, fn ($a, $b) => $a['order'] <=> $b['order']);

                return $items;
            }
        }

        return [];
    }

    /** Names compared as the Next.js port's localeCompare(…, 'en', {sensitivity: 'base'}): ICU, case and accents ignored. */
    public static function byName(array $list): array
    {
        static $coll = null;
        $coll ??= tap(new \Collator('en'), fn ($c) => $c->setStrength(\Collator::PRIMARY));
        usort($list, fn ($a, $b) => $coll->compare($a['name'], $b['name']));

        return $list;
    }

    /** The classes of a category in the Categories block: the current one, its parent and its ancestors (Walker_Category). */
    public static function catClass(int $id, ?int $current): string
    {
        $c = ['cat-item', "cat-item-$id"];
        if ($current === $id) {
            $c[] = 'current-cat';
        }
        $cur = $current ? Site::term($current) : null;
        if ($cur && $cur['taxonomy'] === 'category') {
            if ($cur['parent'] === $id) {
                $c[] = 'current-cat-parent';
            }
            for ($p = $cur['parent']; $p; $p = Site::term($p)['parent'] ?? 0) {
                if ($p === $id) {
                    $c[] = 'current-cat-ancestor';
                }
            }
        }

        return implode(' ', $c);
    }

    /** What the five block widgets of the footer list (the site's default widgets: recent posts and comments, archives, categories). */
    public static function widgets(): array
    {
        $ix = Site::ix();
        $s = Content::site();
        $comments = array_values(array_filter($s['comments'], fn ($c) => (Site::post($c['post'])['status'] ?? null) === 'publish'));
        usort($comments, fn ($a, $b) => [$b['dateGmt'], $b['id']] <=> [$a['dateGmt'], $a['id']]);
        $months = array_values(array_unique(array_map(fn ($p) => substr($p['date'], 0, 7), $ix['posts'])));
        rsort($months);
        $cats = self::byName(array_values(array_filter($s['terms'], fn ($t) => $t['taxonomy'] === 'category' && $t['count'] > 0)));

        return [
            'recent' => array_slice($ix['posts'], 0, 5),
            'comments' => array_slice($comments, 0, 5),
            'months' => $months,
            'cats' => $cats,
        ];
    }

    /** wp_link_pages() as single.php calls it, for a post split with <!--nextpage-->. */
    public static function pageLinks(array $post, int $page): string
    {
        $n = count($post['pages']);
        if ($n < 2) {
            return '';
        }
        $links = [];
        for ($i = 1; $i <= $n; $i++) {
            $links[] = $i === $page
                ? '<span class="post-page-numbers current" aria-current="page">Page '.$i.'</span>'
                : '<a href="'.Content::url($i === 1 ? $post['path'] : $post['path']."$i/").'" class="post-page-numbers">Page '.$i.'</a>';
        }

        return '<nav class="page-links" aria-label="Page">'.implode(' ', $links).'</nav>';
    }

    /** The title the_post_navigation() prints: the_title without the "Protected: " prefix; an empty title gets the label. */
    public static function navTitle(array $p, string $label): string
    {
        return $p['titleRaw'] === '' ? $label : preg_replace('/^(Protected|Private): /', '', $p['title']);
    }

    /** The posts before and after a post in date order: [older, newer]. */
    public static function neighbours(array $post): array
    {
        $list = Site::ix()['posts'];
        $i = array_search($post['id'], array_column($list, 'id'), true);

        return [$list[$i + 1] ?? null, $i > 0 ? $list[$i - 1] : null];
    }

    /**
     * The comment list of a post as wp_list_comments() walks it: oldest first, threads to thread_comments_depth; at the last depth
     * a comment's replies follow it at the same depth. Each row: [comment, depth, classes, children rows].
     */
    public static function commentTree(array $post): array
    {
        $all = Site::commentsOf($post);
        usort($all, fn ($a, $b) => [$a['dateGmt'], $a['id']] <=> [$b['dateGmt'], $b['id']]);
        $max = (int) (Content::site()['site']['options']['thread_comments_depth'] ?? 5);
        $kids = fn (int $parent) => array_values(array_filter($all, fn ($c) => $c['parent'] === $parent));
        $descendants = function (int $id) use (&$descendants, $kids): array {
            $out = [];
            foreach ($kids($id) as $k) {
                $out[] = $k;
                array_push($out, ...$descendants($k['id']));
            }

            return $out;
        };
        $n = 0;
        $item = function (array $c, int $depth, string $thread) use (&$item, &$itemAt, &$n, $kids, $max): array {
            $oddEven = $n++ % 2 === 0 ? 'even' : 'odd alt';
            $sub = $kids($c['id']);
            $cls = ['comment'];
            if ($c['type'] === 'pingback') {
                $cls[] = 'pingback';
            }
            $cls[] = $oddEven;
            if ($depth === 1) {
                $cls[] = $thread;
            }
            $cls[] = "depth-$depth";
            if ($sub) {
                $cls[] = 'parent';
            }
            $children = [];
            if ($sub && $depth < $max) {
                foreach ($sub as $k) {
                    array_push($children, ...$itemAt($k, $depth + 1, ''));
                }
            }

            return ['c' => $c, 'depth' => $depth, 'class' => implode(' ', $cls), 'children' => $children];
        };
        $itemAt = function (array $c, int $depth, string $thread) use (&$item, $descendants, $max): array {
            if ($depth < $max) {
                return [$item($c, $depth, $thread)];
            }
            $rows = [$item($c, $depth, $thread)];
            foreach ($descendants($c['id']) as $d) {
                $rows[] = $item($d, $depth, '');
            }

            return $rows;
        };
        $rows = [];
        $top = 0;
        foreach ($kids(0) as $c) {
            $thread = $top++ % 2 === 0 ? 'thread-even' : 'thread-odd thread-alt';
            array_push($rows, ...$itemAt($c, 1, $thread));
        }

        return ['count' => count($all), 'rows' => $rows];
    }

    /**
     * the_posts_pagination() as the theme calls it: prev/next with icons, mid_size 0, "Page n" labels. Returns the HTML of the
     * <nav>, or '' for one page.
     */
    public static function pagination(int $paged, int $total, string $base, string $query = ''): string
    {
        if ($total < 2) {
            return '';
        }
        $href = fn (int $n) => self::e(Content::url($n === 1 ? $base : "{$base}page/$n/").$query);
        $items = [];
        $dots = false;
        for ($n = 1; $n <= $total; $n++) {
            if ($n === $paged) {
                $items[] = '<span aria-current="page" class="page-numbers current">Page '.$n.'</span>';
                $dots = true;
            } elseif ($n === 1 || $n === $total || abs($n - $paged) <= 0) {
                $items[] = '<a class="page-numbers" href="'.$href($n).'">Page '.$n.'</a>';
                $dots = true;
            } elseif ($dots) {
                $items[] = '<span class="page-numbers dots">…</span>';
                $dots = false;
            }
        }
        $h = '<nav class="navigation pagination" aria-label="Posts pagination"><h2 class="screen-reader-text">Posts pagination</h2><div class="nav-links">';
        if ($paged > 1) {
            $h .= '<a class="prev page-numbers" href="'.$href($paged - 1).'">'.self::icon('arrow_left').' <span class="nav-prev-text">Newer <span class="nav-short">posts</span></span></a>';
        }
        foreach ($items as $i => $it) {
            $h .= ($i > 0 || $paged > 1 ? "\n" : '').$it;
        }
        if ($paged < $total) {
            $h .= "\n".'<a class="next page-numbers" href="'.$href($paged + 1).'"><span class="nav-next-text">Older <span class="nav-short">posts</span></span> '.self::icon('arrow_right').'</a>';
        }

        return $h.'</div></nav>';
    }
}
