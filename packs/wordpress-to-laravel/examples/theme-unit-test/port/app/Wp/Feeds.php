<?php

namespace App\Wp;

/**
 * Feeds (RSS 2, RSS 0.92, RDF, Atom; posts and comments), the core sitemaps and robots.txt, byte for byte as WordPress writes
 * them: a port of wp-includes/feed-*.php and wp-includes/sitemaps/, as plain PHP strings (a Blade view would lose the leading
 * whitespace, setup.06). The whitespace follows the PHP templates (PHP drops the one newline after "?>"). The counters and the
 * request-dependent parts follow rules feeds.04, feeds.08 and feeds.09 of wordpress-to-nextjs. GPL-2.0-or-later, see LICENSE.
 *
 * Each method returns [body, content type, last build date (GMT, for Last-Modified)].
 */
final class Feeds
{
    private const DECL = '<?xml version="1.0" encoding="UTF-8"?>';

    private const NAMED = ['raquo' => '&#187;', 'laquo' => '&#171;', 'hellip' => '&#8230;', 'nbsp' => '&#160;', 'ndash' => '&#8211;', 'mdash' => '&#8212;', 'rsquo' => '&#8217;', 'lsquo' => '&#8216;', 'rdquo' => '&#8221;', 'ldquo' => '&#8220;'];

    private const FORMAT_NAMES = ['aside' => 'Asides', 'gallery' => 'Galleries', 'image' => 'Images', 'video' => 'Videos', 'quote' => 'Quotes', 'link' => 'Links', 'status' => 'Statuses', 'audio' => 'Audio', 'chat' => 'Chats'];

    /** What the feed's request knows that a post rendered alone did not: its address, its queried object and its search words. */
    private static array $request = ['target' => '/feed/', 'queriedId' => 0, 'search' => null, 'listing' => null];

    private static function rssPer(): int
    {
        return (int) (Content::site()['site']['options']['posts_per_rss'] ?? 10);
    }

    /** esc_html(): no double encoding of entities, quotes encoded. */
    public static function escTitle(string $s): string
    {
        $s = preg_replace('/&(?!#\d+;|#x[0-9a-f]+;|[a-z][a-z0-9]*;)/i', '&amp;', $s);

        return str_replace(['<', '>', '"', "'"], ['&lt;', '&gt;', '&quot;', '&#039;'], $s);
    }

    private static function ent2ncr(string $s): string
    {
        return preg_replace_callback('/&([a-z]+);/', fn ($m) => self::NAMED[$m[1]] ?? $m[0], $s);
    }

    /** the_title_rss: strip_tags, ent2ncr, then esc_html of a title WordPress already texturized. */
    private static function titleRss(string $html): string
    {
        return self::escTitle(self::ent2ncr(strip_tags($html)));
    }

    private static function authorName(array $p): string
    {
        return Site::author($p['author'])['displayName'] ?? '';
    }

    private static function hasComments(array $p): bool
    {
        return count(Site::commentsOf($p)) > 0 || $p['commentStatus'] === 'open';
    }

    private static function permalink(array $p): string
    {
        return Content::origin().($p['path'] ?? '/');
    }

    private static function feedOf(array $p): array
    {
        return ($p['feed'] ?? null) ?: ['content' => '', 'description' => '', 'categories' => ''];
    }

    /** get_wp_title_rss(): the site's name, or "<archive title> – <site name>" for an archive feed. */
    private static function feedTitle(array $l): string
    {
        $name = Content::site()['site']['name'];
        if ($l['kind'] === 'home') {
            return $name;
        }
        $t = $l['kind'] === 'search' ? 'Search Results for &#8220;'.$l['q'].'&#8221;' : Head::listingName($l);

        return self::ent2ncr($t).' &#8211; '.$name;
    }

    private static function newestPost(): string
    {
        $d = array_map(fn ($p) => $p['modifiedGmt'], Site::ix()['posts']);
        rsort($d);

        return $d[0] ?? '';
    }

    /** get_feed_build_date(): the newest of what the feed lists; nothing listed, the newest modification of any post. */
    private static function buildDate(array $dates): string
    {
        rsort($dates);

        return $dates[0] ?? self::newestPost();
    }

    private static function commentsBuildDate(array $list, ?array $post): string
    {
        $d = array_map(fn ($c) => $c['dateGmt'], $list);
        $d[] = $post ? $post['modifiedGmt'] : self::newestPost();
        rsort($d);

        return $d[0];
    }

    // ---- one feed is one WordPress request: what counts per request is counted again here, over the items in feed order.

    /** Counter families of a request, as they appear in the exported text of a post rendered alone (each starts at 1 there). */
    private const FAMILIES = [
        // wp_unique_id(): one counter for every prefix (navigation, archives, gallery, search, accordion-item, playlist blocks)
        ['/(\b(?:modal|wp-block-archives|wp-block-gallery|wp-block-search__input|accordion-item|playlist)-)(\d+)\b/', 'unique-id'],
        ['/(\bis-style-[a-z0-9-]+?--)(\d+)\b/', 'unique-id'], // block style variation instances (wp_unique_id() too)
        ['/(\bwp-duotone-(?:[0-9a-f]{6}-)+)(\d+)\b/', 'unique-id'], // a custom duotone filter (WP_Duotone, wp_unique_id())
        ['/(\bwp-block-categories-)(\d+)\b/', 'categories'], // the Categories block's own static counter
        ['/((?<![\w-])gallery-)(\d+)(?=[\'"-])/', 'gallery'], // the [gallery] shortcode's instance counter
        ['/(\baudio-\d+-)(\d+)/', 'audio'], // the [audio] shortcode's instance counter
    ];

    /** WordPress's loading optimisation of the_content() images, per request (wp_get_loading_optimization_attributes()). */
    private static function loadingPass(string $html, array &$state): string
    {
        // wp_filter_content_tags() decides once per distinct tag and replaces every copy of it (str_replace)
        $done = [];

        return preg_replace_callback('/<(img|iframe)\b([^>]*)>/', function ($m) use (&$state, &$done) {
            $name = $m[1];
            // the attributes WordPress added in the export's request come first: drop them and decide again for this request
            $attrs = preg_replace('/^ (?:loading="lazy" |fetchpriority="high" )(?=decoding=|[a-z])/', ' ', $m[2]);
            $attrs = preg_replace('/ sizes="auto, /', ' sizes="', $attrs, 1);
            $key = $name.$attrs;
            if (isset($done[$key])) {
                return $done[$key];
            }
            $w = preg_match('/\swidth="(\d+)"/', $attrs, $mw) ? (int) $mw[1] : null;
            $h = preg_match('/\sheight="(\d+)"/', $attrs, $mh) ? (int) $mh[1] : null;
            $fixed = $w === null || $h === null || preg_match('/\sloading=/', $attrs) || preg_match('/\sfetchpriority=/', $attrs);
            if (! $fixed && $state['count'] < 3) {
                if ($state['high'] && $name === 'img' && $w * $h >= 50000) {
                    $attrs = ' fetchpriority="high"'.$attrs;
                    $state['high'] = false;
                }
            } elseif (! $fixed) {
                $attrs = ' loading="lazy"'.$attrs;
            }
            if (! $fixed) {
                $state['count']++;
            }
            // wp_img_tag_add_auto_sizes(): "auto, " starts the sizes of a lazy image only
            if ($name === 'img' && str_contains($attrs, ' loading="lazy"')) {
                $attrs = preg_replace('/ sizes="/', ' sizes="auto, ', $attrs, 1);
            }

            return $done[$key] = "<$name$attrs>";
        }, $html);
    }

    /** get_the_archive_title() of a listing ('' when the request is no archive). */
    private static function archiveTitle(?array $l): string
    {
        if (! $l) {
            return '';
        }
        if ($l['kind'] === 'term') {
            $t = $l['term'];
            if ($t['taxonomy'] === 'post_format') {
                return self::FORMAT_NAMES[str_replace('post-format-', '', $t['slug'])] ?? $t['name'];
            }

            return ($t['taxonomy'] === 'category' ? 'Category' : 'Tag').': <span>'.$t['name'].'</span>';
        }
        if ($l['kind'] === 'author') {
            return 'Author: <span>'.$l['author']['displayName'].'</span>';
        }
        if ($l['kind'] === 'date') {
            if ($l['d'] ?? null) {
                return 'Day: <span>'.Dates::date("{$l['y']}-{$l['m']}-{$l['d']}").'</span>';
            }
            if ($l['m'] ?? null) {
                return 'Month: <span>'.Dates::month($l['y'], $l['m']).'</span>';
            }

            return 'Year: <span>'.$l['y'].'</span>';
        }

        return '';
    }

    /** wp-includes/blocks/query-title.php and term-description.php for this feed's request. */
    private static function requestBlock(string $name, array $attrs): string
    {
        $l = self::$request['listing'];
        $align = is_string($attrs['textAlign'] ?? null) ? 'has-text-align-'.$attrs['textAlign'] : '';
        $cls = fn (string $base, string $extra) => implode(' ', array_filter([$base, $extra, is_string($attrs['className'] ?? null) ? $attrs['className'] : ''], 'strlen'));
        if ($name === 'core/query-title') {
            $type = $attrs['type'] ?? null;
            $isArchive = $l && $l['kind'] !== 'home' && $l['kind'] !== 'search';
            $isSearch = ($l['kind'] ?? null) === 'search';
            if (! $type || ($type === 'archive' && ! $isArchive) || ($type === 'search' && ! $isSearch) || $type === 'post-type') {
                return '';
            }
            $title = $isArchive ? self::archiveTitle($l) : '';
            if ($isSearch) {
                $title = ! empty($attrs['showSearchTerm']) ? 'Search results for: &#8220;'.self::escTitle($l['q']).'&#8221;' : 'Search results';
            }
            $level = (int) ($attrs['level'] ?? 1);
            $tag = $level === 0 ? 'p' : "h$level";

            return "<$tag class=\"".$cls('wp-block-query-title', $align)."\">$title</$tag>";
        }
        if ($name === 'core/term-description') {
            if (($l['kind'] ?? null) !== 'term' || ! $l['term']['description']) {
                return '';
            }

            return '<div class="'.$cls('wp-block-term-description', $align).'"><p>'.$l['term']['description']."</p>\n</div>";
        }

        return '';
    }

    /** PHP's urlencode(): everything but letters, digits and -_. encoded, a space as +. */
    private static function phpUrlencode(string $x): string
    {
        return urlencode($x);
    }

    /** The export renders a post as a single view; in a feed the Post Navigation Link block writes nothing (is_singular()). */
    private static function notSingular(string $html): string
    {
        return preg_replace('/<div class="post-navigation-link-(?:next|previous) wp-block-post-navigation-link">[\s\S]*?<\/div>/', '', $html);
    }

    /** Parts of the exported text that WordPress writes from the request (rule feeds.08 of wordpress-to-nextjs). */
    private static function perRequest(string $html): string
    {
        $parts = explode('?', self::$request['target'], 2);
        $path = $parts[0];
        $query = $parts[1] ?? '';
        $amp = str_replace('&', '&#038;', $query);
        $t = preg_replace_callback('/href="\?(query-\d+-page=\d+)"( class="wp-block-query-pagination-(?:next|previous)")/', fn ($m) => 'href="'.$path.'?'.($query !== '' ? $amp.'&#038;' : '').$m[1].'"'.$m[2], $html);
        $t = preg_replace_callback('/(class="page-numbers" href="\?query-\d+-page=\d+)"/', fn ($m) => $m[1].($query !== '' ? '&#038;'.$amp : '').'"', $t);
        // blocks that write what the request is, left as markers by the export (wp-export.php rwa_request_block_marker)
        $t = preg_replace_callback('/<!--rwa:(core\/[a-z-]+) (\{.*?\})-->/', fn ($m) => self::requestBlock($m[1], json_decode($m[2], true) ?: []), $t);
        // wp_list_categories() on a category archive: the queried category is current, its parents are marked (Walker_Category)
        $l = self::$request['listing'];
        $cur = ($l['kind'] ?? null) === 'term' && $l['term']['taxonomy'] === 'category' ? $l['term'] : null;
        if ($cur) {
            $t = preg_replace_callback('/<li class="cat-item cat-item-(\d+)"><a /', function ($m) use ($cur) {
                $id = (int) $m[1];
                $c = [];
                if ($id === $cur['id']) {
                    $c[] = 'current-cat';
                } elseif ($cur['parent'] === $id) {
                    $c[] = 'current-cat-parent';
                }
                for ($q = $cur['parent']; $q; $q = Site::term($q)['parent'] ?? 0) {
                    if ($q === $id) {
                        $c[] = 'current-cat-ancestor';
                        break;
                    }
                }
                if (! $c) {
                    return $m[0];
                }

                return "<li class=\"cat-item cat-item-$id ".implode(' ', $c).'"><a '.($id === $cur['id'] ? 'aria-current="page" ' : '');
            }, $t);
        }
        // the Login/out block sends the visitor back to the address asked for
        $t = preg_replace_callback('/(wp-block-loginout"><a href="[^"]*?\/wp-login\.php\?redirect_to=)[^"&]*/', fn ($m) => $m[1].self::phpUrlencode(Content::origin().self::$request['target']), $t);
        if (self::$request['search'] !== null) {
            $t = preg_replace_callback('/(<input class="wp-block-search__input"[^>]*? value=")("[^>]*>)/', fn ($m) => $m[1].self::escTitle(self::$request['search']).$m[2], $t);
        }
        if (self::$request['queriedId']) {
            $active = Site::post(self::$request['queriedId']);
            $ancestors = [];
            if (($active['type'] ?? null) === 'page') {
                for ($q = $active['parent']; $q; $q = Site::post($q)['parent'] ?? 0) {
                    $ancestors[] = $q;
                }
            }
            $origin = Content::origin();
            $t = preg_replace_callback(
                '/(class="wp-block-pages-list__item)([^"]*"[^>]*><a class="wp-block-pages-list__item__link[^"]*" href=")([^"]*)"/',
                function ($m) use ($ancestors, $origin) {
                    $href = $m[3];
                    $page = Site::ix()['byPath'][str_starts_with($href, $origin) ? substr($href, strlen($origin)) : $href] ?? null;
                    if (! $page) {
                        return $m[0];
                    }
                    if ($page['id'] === self::$request['queriedId']) {
                        return $m[1].' current-menu-item'.$m[2].$href.'" aria-current="page"';
                    }
                    if (in_array($page['id'], $ancestors, true)) {
                        return $m[1].' current-menu-ancestor'.$m[2].$href.'"';
                    }

                    return $m[0];
                },
                $t,
            );
        }

        return $t;
    }

    /** The feed text of each post as it appears in this feed: counters continued from the items before it. */
    private static function inFeed(array $posts): array
    {
        $offset = [];
        $state = ['count' => 0, 'high' => true];
        $out = [];
        $blocksSeen = false; // a post with blocks went through the_content earlier in this request (feeds.09)
        foreach ($posts as $p) {
            $f = self::feedOf($p);
            if ($blocksSeen && array_key_exists('contentAfterBlocks', $f)) {
                $f['content'] = $f['contentAfterBlocks'];
            }
            if (! $p['protected'] && str_contains($p['search']['content'] ?? '', '<!-- wp:')) {
                $blocksSeen = true;
            }
            $used = [];
            $renumber = function (string $text) use (&$used, $offset): string {
                foreach (self::FAMILIES as [$re, $family]) {
                    $text = preg_replace_callback($re, function ($m) use (&$used, $offset, $family) {
                        $used[$family] = max($used[$family] ?? 0, (int) $m[2]);

                        return $m[1].((int) $m[2] + ($offset[$family] ?? 0));
                    }, $text);
                }

                return $text;
            };
            $description = $renumber($f['description']);
            // the Categories block counts every render, also a list, whose number is not written: count the blocks themselves
            $used['categories'] = max($used['categories'] ?? 0, preg_match_all('/class="wp-block-categories-(?:list|dropdown) /', $f['content']));
            $content = self::loadingPass(self::perRequest(self::notSingular($renumber($f['content']))), $state);
            foreach ($used as $k => $v) {
                $offset[$k] = ($offset[$k] ?? 0) + $v;
            }
            $out[$p['id']] = ['description' => $description, 'content' => $content];
        }

        return $out;
    }

    /** The enclosures a post stores (meta "enclosure": url, length, type on separate lines). */
    private static function enclosuresOf(array $p): array
    {
        $out = [];
        foreach ($p['enclosure'] ?? [] as $e) {
            $x = explode("\n", $e);
            if (count($x) >= 3) {
                $out[] = $x;
            }
        }

        return $out;
    }

    private static function encType(string $t): string
    {
        return explode(' ', trim($t))[0];
    }

    private static function postItemRss2(array $p, array $text): string
    {
        $n = count(Site::commentsOf($p));
        $c = self::hasComments($p);
        $f = array_merge(self::feedOf($p), $text);
        $link = self::permalink($p);
        $enc = '';
        foreach (self::enclosuresOf($p) as [$u, $len, $type]) {
            $enc .= '<enclosure url="'.trim($u).'" length="'.trim($len).'" type="'.self::encType($type)."\" />\n";
        }

        return "\t<item>\n"
            ."\t\t<title>".self::titleRss($p['title'])."</title>\n"
            ."\t\t<link>$link</link>\n"
            ."\t\t".($c ? "\t\t\t<comments>$link".($n ? '#comments' : '#respond')."</comments>\n\t\t" : '')."\n"
            ."\t\t<dc:creator><![CDATA[".self::authorName($p)."]]></dc:creator>\n"
            ."\t\t<pubDate>".Dates::rfc822($p['dateGmt'])."</pubDate>\n"
            ."\t\t".$f['categories']
            ."\t\t<guid isPermaLink=\"false\">{$p['guid']}</guid>\n"
            ."\n"
            ."\t\t\t\t\t<description><![CDATA[{$f['description']}]]></description>\n"
            ."\t\t\t\t\t\t\t\t\t\t<content:encoded><![CDATA[{$f['content']}]]></content:encoded>\n"
            ."\t\t\t\t\t\n"
            ."\t\t".($c ? "\t\t\t<wfw:commentRss>{$link}feed/</wfw:commentRss>\n\t\t\t<slash:comments>$n</slash:comments>\n\t\t" : '')."\n"
            ."\t\t$enc\n"
            ."\t\t\t</item>\n";
    }

    private static function rss2(array $l, string $self, array $posts): string
    {
        $s = Content::site()['site'];
        $t = self::inFeed($posts);
        $items = $posts ? implode("\t", array_map(fn ($p) => self::postItemRss2($p, $t[$p['id']]), $posts))."\t" : '';

        return self::DECL."<rss version=\"2.0\"\n"
            ."\txmlns:content=\"http://purl.org/rss/1.0/modules/content/\"\n"
            ."\txmlns:wfw=\"http://wellformedweb.org/CommentAPI/\"\n"
            ."\txmlns:dc=\"http://purl.org/dc/elements/1.1/\"\n"
            ."\txmlns:atom=\"http://www.w3.org/2005/Atom\"\n"
            ."\txmlns:sy=\"http://purl.org/rss/1.0/modules/syndication/\"\n"
            ."\txmlns:slash=\"http://purl.org/rss/1.0/modules/slash/\"\n"
            ."\t>\n\n<channel>\n"
            ."\t<title>".self::feedTitle($l)."</title>\n"
            ."\t<atom:link href=\"$self\" rel=\"self\" type=\"application/rss+xml\" />\n"
            ."\t<link>".Content::origin()."</link>\n"
            ."\t<description>{$s['description']}</description>\n"
            ."\t<lastBuildDate>".Dates::rfc822(self::buildDate(array_map(fn ($p) => $p['modifiedGmt'], $posts)))."</lastBuildDate>\n"
            ."\t<language>en-US</language>\n"
            ."\t<sy:updatePeriod>\n\thourly\t</sy:updatePeriod>\n"
            ."\t<sy:updateFrequency>\n\t1\t</sy:updateFrequency>\n"
            ."\t<generator>https://laravel.com/</generator>\n"
            .$items
            ."</channel>\n</rss>\n";
    }

    /** The comments a comments feed lists: approved comments, newest first (posts_per_rss of them). */
    private static function feedComments(?array $post): array
    {
        $all = $post ? Site::commentsOf($post) : array_values(array_filter(Content::site()['comments'], fn ($c) => (Site::post($c['post'])['status'] ?? null) === 'publish'));
        usort($all, fn ($a, $b) => [$b['dateGmt'], $b['id']] <=> [$a['dateGmt'], $a['id']]);

        return array_slice($all, 0, self::rssPer());
    }

    private static function escHtml(string $x): string
    {
        return str_replace(['&', '<', '>', '"'], ['&amp;', '&lt;', '&gt;', '&quot;'], $x);
    }

    /** In a feed WordPress puts "In reply to <parent>." in front of a reply (get_comment_text() for feeds). */
    private static function replyPrefix(array $c): ?array
    {
        if (! $c['parent']) {
            return null;
        }
        $parent = null;
        foreach (Content::site()['comments'] as $x) {
            if ($x['id'] === $c['parent']) {
                $parent = $x;
                break;
            }
        }
        $p = Site::post($c['post']);
        if (! $parent || ! $p) {
            return null;
        }
        $raw = 'In reply to <a href="'.self::permalink($p).'#comment-'.$parent['id'].'">'.$parent['author'].'</a>.';

        return ['raw' => $raw, 'html' => "<p>$raw</p>\n"];
    }

    private static function commentItemRss2(array $c, bool $singular): string
    {
        $p = Site::post($c['post']);
        $author = self::ent2ncr($c['author']);
        $title = $singular ? "By: $author" : 'Comment on '.self::titleRss($p['title'])." by $author";
        $reply = self::replyPrefix($c);
        $body = $p['protected']
            ? "\t\t\t<description>Protected Comments: Please enter your password to view comments.</description>\n"
                ."\t\t\t<content:encoded><![CDATA[".($p['passwordForm'] ?? '')."]]></content:encoded>\n"
            : "\t\t\t<description><![CDATA[".($reply ? self::escHtml($reply['raw'])."\n\n" : '').$c['contentRss']."]]></description>\n"
                ."\t\t\t<content:encoded><![CDATA[".($reply ? $reply['html'] : '').$c['content']."]]></content:encoded>\n";
        $link = self::permalink($p);

        return "\t<item>\n"
            ."\t\t<title>\n\t\t$title\t\t</title>\n"
            ."\t\t<link>$link#comment-{$c['id']}</link>\n\n"
            ."\t\t<dc:creator><![CDATA[$author]]></dc:creator>\n"
            ."\t\t<pubDate>".Dates::rfc822($c['dateGmt'])."</pubDate>\n"
            ."\t\t<guid isPermaLink=\"false\">{$p['guid']}#comment-{$c['id']}</guid>\n\n"
            ."\t\t$body\t\t\n"
            ."\t\t\t</item>\n";
    }

    private static function rss2Comments(string $self, ?array $post): array
    {
        $s = Content::site()['site'];
        $list = self::feedComments($post);
        $title = $post ? 'Comments on: '.self::titleRss($post['title']) : 'Comments for '.$s['name'];
        $build = self::commentsBuildDate($list, $post);
        $items = $list ? implode("\t", array_map(fn ($c) => self::commentItemRss2($c, (bool) $post), $list))."\t" : '';
        $body = self::DECL."<rss version=\"2.0\"\n"
            ."\txmlns:content=\"http://purl.org/rss/1.0/modules/content/\"\n"
            ."\txmlns:dc=\"http://purl.org/dc/elements/1.1/\"\n"
            ."\txmlns:atom=\"http://www.w3.org/2005/Atom\"\n"
            ."\txmlns:sy=\"http://purl.org/rss/1.0/modules/syndication/\"\n"
            ."\t\n\t>\n<channel>\n"
            ."\t<title>\n\t$title\t</title>\n"
            ."\t<atom:link href=\"$self\" rel=\"self\" type=\"application/rss+xml\" />\n"
            ."\t<link>".($post && $post['type'] === 'post' ? self::permalink($post) : Content::origin())."</link>\n"
            ."\t<description>{$s['description']}</description>\n"
            ."\t<lastBuildDate>".Dates::rfc822($build)."</lastBuildDate>\n"
            ."\t<sy:updatePeriod>\n\thourly\t</sy:updatePeriod>\n"
            ."\t<sy:updateFrequency>\n\t1\t</sy:updateFrequency>\n"
            ."\t<generator>https://laravel.com/</generator>\n"
            .$items
            ."</channel>\n</rss>\n";

        return [$body, 'application/rss+xml', $build];
    }

    private static function atomCategories(array $p): string
    {
        $out = '';
        foreach ([...$p['categories'], ...$p['tags']] as $id) {
            $out .= '<category scheme="'.Content::origin().'" term="'.(Site::term($id)['name'] ?? '').'" />';
        }

        return $out;
    }

    private static function atom(array $l, string $self, array $posts): string
    {
        $s = Content::site()['site'];
        $origin = Content::origin();
        $texts = self::inFeed($posts);
        $entries = implode("\t", array_map(function ($p) use ($texts) {
            $a = Site::author($p['author']);
            $n = count(Site::commentsOf($p));
            $c = self::hasComments($p);
            $f = array_merge(self::feedOf($p), $texts[$p['id']]);
            $link = self::permalink($p);
            $enc = '';
            foreach (self::enclosuresOf($p) as [$u, $len, $type]) {
                $enc .= '<link href="'.trim($u).'" rel="enclosure" length="'.trim($len).'" type="'.self::encType($type)."\" />\n";
            }

            return "\t<entry>\n"
                ."\t\t<author>\n"
                ."\t\t\t<name>".($a['displayName'] ?? '')."</name>\n"
                ."\t\t\t".(($a['url'] ?? '') !== '' ? "\t\t\t\t<uri>{$a['url']}</uri>\n\t\t\t\t" : '')."\t\t</author>\n\n"
                ."\t\t<title type=\"html\"><![CDATA[".self::titleRss($p['title'])."]]></title>\n"
                ."\t\t<link rel=\"alternate\" type=\"text/html\" href=\"$link\" />\n\n"
                ."\t\t<id>{$p['guid']}</id>\n"
                ."\t\t<updated>".Dates::isoZ($p['modifiedGmt'])."</updated>\n"
                ."\t\t<published>".Dates::isoZ($p['dateGmt'])."</published>\n"
                ."\t\t".self::atomCategories($p)."\n"
                ."\t\t<summary type=\"html\"><![CDATA[{$f['description']}]]></summary>\n\n"
                ."\t\t\t\t\t<content type=\"html\" xml:base=\"$link\"><![CDATA[{$f['content']}]]></content>\n"
                ."\t\t\n"
                ."\t\t"
                .$enc
                .($c ? "\t\t\t<link rel=\"replies\" type=\"text/html\" href=\"$link#comments\" thr:count=\"$n\" />\n"
                    ."\t\t\t<link rel=\"replies\" type=\"application/atom+xml\" href=\"{$link}feed/atom/\" thr:count=\"$n\" />\n"
                    ."\t\t\t<thr:total>$n</thr:total>\n\t\t" : '')
                ."\t</entry>\n";
        }, $posts));

        return self::DECL."<feed\n"
            ."\txmlns=\"http://www.w3.org/2005/Atom\"\n"
            ."\txml:lang=\"en-US\"\n"
            ."\txmlns:thr=\"http://purl.org/syndication/thread/1.0\"\n"
            ."\t>\n"
            ."\t<title type=\"text\">".self::feedTitle($l)."</title>\n"
            ."\t<subtitle type=\"text\">{$s['description']}</subtitle>\n\n"
            ."\t<updated>".Dates::isoZ(self::buildDate(array_map(fn ($p) => $p['modifiedGmt'], $posts)))."</updated>\n\n"
            ."\t<link rel=\"alternate\" type=\"text/html\" href=\"$origin\" />\n"
            ."\t<id>$origin/feed/atom/</id>\n"
            ."\t<link rel=\"self\" type=\"application/atom+xml\" href=\"$self\" />\n\n"
            ."\t<generator uri=\"https://laravel.com/\">Laravel</generator>\n"
            .($posts ? "$entries\t" : '')
            ."</feed>\n";
    }

    private static function atomComments(string $self, ?array $post): array
    {
        $s = Content::site()['site'];
        $list = self::feedComments($post);
        $title = $post ? 'Comments on '.self::titleRss($post['title']) : 'Comments for '.$s['name'];
        $entries = implode("\t", array_map(function ($c) use ($post) {
            $p = Site::post($c['post']);
            $t = $post ? "By: {$c['author']}" : 'Comment on '.self::titleRss($p['title'])." by {$c['author']}";
            $link = self::permalink($p);
            $content = $p['protected'] ? ($p['passwordForm'] ?? '') : (self::replyPrefix($c)['html'] ?? '').$c['content'];

            return "\t<entry>\n"
                ."\t\t<title>\n\t\t$t\t\t</title>\n"
                ."\t\t<link rel=\"alternate\" href=\"$link#comment-{$c['id']}\" type=\"text/html\" />\n\n"
                ."\t\t<author>\n"
                ."\t\t\t<name>{$c['author']}</name>\n"
                ."\t\t\t".($c['authorUrl'] ? "<uri>{$c['authorUrl']}</uri>" : '')."\n"
                ."\t\t</author>\n\n"
                ."\t\t<id>{$p['guid']}#comment-{$c['id']}</id>\n"
                ."\t\t<updated>".Dates::isoZ($c['dateGmt'])."</updated>\n"
                ."\t\t<published>".Dates::isoZ($c['dateGmt'])."</published>\n\n"
                ."\t\t\t\t\t<content type=\"html\" xml:base=\"$link#comment-{$c['id']}\"><![CDATA[$content]]></content>\n"
                ."\t\t\n"
                // a top-level comment answers the post, a reply its parent comment (feed-atom-comments.php)
                .($c['parent']
                    ? "\t\t\t\t\t<thr:in-reply-to ref=\"{$p['guid']}#comment-{$c['parent']}\" href=\"$link#comment-{$c['parent']}\" type=\"text/html\" />\n"
                    : "\t\t\t\t\t<thr:in-reply-to ref=\"{$p['guid']}\" href=\"$link\" type=\"text/html\" />\n")
                ."\t\t\t\t</entry>\n";
        }, $list));
        $build = self::commentsBuildDate($list, $post);
        $alternate = $post ? self::permalink($post).(count(Site::commentsOf($post)) ? '#comments' : '#respond') : Content::origin();
        $body = '<?xml version="1.0" encoding="UTF-8" ?><feed'."\n"
            ."\txmlns=\"http://www.w3.org/2005/Atom\"\n"
            ."\txml:lang=\"en-US\"\n"
            ."\txmlns:thr=\"http://purl.org/syndication/thread/1.0\"\n"
            ."\t>\n"
            ."\t<title type=\"text\">\n\t$title\t</title>\n"
            ."\t<subtitle type=\"text\">{$s['description']}</subtitle>\n\n"
            ."\t<updated>".Dates::isoZ($build)."</updated>\n\n"
            ."\t<link rel=\"alternate\" type=\"text/html\" href=\"$alternate\" />\n"
            ."\t<link rel=\"self\" type=\"application/atom+xml\" href=\"$self\" />\n"
            ."\t<id>$self</id>\n"
            ."\t<generator uri=\"https://laravel.com/\">Laravel</generator>\n"
            .($list ? "$entries\t" : '')
            ."</feed>\n";

        return [$body, 'application/atom+xml', $build];
    }

    private static function rdf(array $l, array $posts): string
    {
        $s = Content::site()['site'];
        $origin = Content::origin();
        $texts = self::inFeed($posts);
        $lis = implode('', array_map(fn ($p) => "\t\t\t\t\t<rdf:li rdf:resource=\"".self::permalink($p)."\"/>\n", $posts));
        $items = implode('', array_map(function ($p) use ($texts) {
            $f = array_merge(self::feedOf($p), $texts[$p['id']]);
            $subjects = implode('', array_map(fn ($id) => "\t\t<dc:subject><![CDATA[".(Site::term($id)['name'] ?? '')."]]></dc:subject>\n", [...$p['categories'], ...$p['tags']]));
            $link = self::permalink($p);

            return "<item rdf:about=\"$link\">\n"
                ."\t<title>".self::titleRss($p['title'])."</title>\n"
                ."\t<link>$link</link>\n\n"
                ."\t<dc:creator><![CDATA[".self::authorName($p)."]]></dc:creator>\n"
                ."\t<dc:date>".Dates::isoZ($p['dateGmt'])."</dc:date>\n"
                ."\t$subjects\n"
                ."\t\t\t<description><![CDATA[{$f['description']}]]></description>\n"
                ."\t\t<content:encoded><![CDATA[{$f['content']}]]></content:encoded>\n"
                ."\t\n\t</item>\n";
        }, $posts));

        return self::DECL."<rdf:RDF\n"
            ."\txmlns=\"http://purl.org/rss/1.0/\"\n"
            ."\txmlns:rdf=\"http://www.w3.org/1999/02/22-rdf-syntax-ns#\"\n"
            ."\txmlns:dc=\"http://purl.org/dc/elements/1.1/\"\n"
            ."\txmlns:sy=\"http://purl.org/rss/1.0/modules/syndication/\"\n"
            ."\txmlns:admin=\"http://webns.net/mvcb/\"\n"
            ."\txmlns:content=\"http://purl.org/rss/1.0/modules/content/\"\n"
            ."\t>\n"
            ."<channel rdf:about=\"$origin\">\n"
            ."\t<title>".self::feedTitle($l)."</title>\n"
            ."\t<link>$origin</link>\n"
            ."\t<description>{$s['description']}</description>\n"
            ."\t<dc:date>".Dates::isoZ(self::buildDate(array_map(fn ($p) => $p['modifiedGmt'], $posts)))."\t</dc:date>\n"
            ."\t<sy:updatePeriod>\n\thourly\t</sy:updatePeriod>\n"
            ."\t<sy:updateFrequency>\n\t1\t</sy:updateFrequency>\n"
            ."\t<sy:updateBase>2000-01-01T12:00+00:00</sy:updateBase>\n"
            // RDF names WordPress outside a <generator> element: the original's text, kept (feeds.03 of wordpress-to-nextjs)
            ."\t<admin:generatorAgent rdf:resource=\"https://wordpress.org/?v={$s['version']}\" />\n"
            ."\t<items>\n\t\t<rdf:Seq>\n"
            .$lis
            ."\t\t\t\t</rdf:Seq>\n\t</items>\n</channel>\n"
            .$items
            ."</rdf:RDF>\n";
    }

    private static function rss092(array $l, array $posts): string
    {
        $s = Content::site()['site'];
        $items = implode('', array_map(fn ($p) => "\t<item>\n\t\t<title>".self::titleRss($p['title'])."</title>\n\t\t<description><![CDATA[".(self::feedOf($p)['description'])."]]></description>\n\t\t<link>".self::permalink($p)."</link>\n\t\t\t</item>\n", $posts));

        return self::DECL."<rss version=\"0.92\">\n<channel>\n"
            ."\t<title>".self::feedTitle($l)."</title>\n"
            ."\t<link>".Content::origin()."</link>\n"
            ."\t<description>{$s['description']}</description>\n"
            ."\t<lastBuildDate>".Dates::rfc822(self::buildDate(array_map(fn ($p) => $p['modifiedGmt'], $posts)))."</lastBuildDate>\n"
            ."\t<docs>http://backend.userland.com/rss092</docs>\n"
            ."\t<language>en-US</language>\n"
            ."\t<!-- generator=\"WordPress/{$s['version']}\" -->\n\n"
            .$items
            ."</channel>\n</rss>\n";
    }

    /** A feed for the request target ($target: path and query as requested). */
    public static function feed(array $f, string $target): array
    {
        $origin = Content::origin();
        $l = $f['of'] === 'posts' ? $f['listing'] : null;
        self::$request = [
            'target' => $target,
            'queriedId' => match (true) {
                ($l['kind'] ?? null) === 'term' => $l['term']['id'],
                ($l['kind'] ?? null) === 'author' => $l['author']['id'],
                $f['of'] === 'comments' && $f['post'] => $f['post']['id'],
                default => 0,
            },
            'search' => ($l['kind'] ?? null) === 'search' ? $l['q'] : null,
            'listing' => $l,
        ];
        $self = str_contains($target, '?') ? $origin.$target : $origin.explode('?', $target)[0];
        if ($f['of'] === 'comments') {
            return $f['format'] === 'atom' ? self::atomComments($self, $f['post']) : self::rss2Comments($self, $f['post']);
        }
        $posts = array_slice(Resolver::listOf($l, true), 0, self::rssPer());
        $build = self::buildDate(array_map(fn ($p) => $p['modifiedGmt'], $posts));

        return match ($f['format']) {
            'atom' => [self::atom($l, $self, $posts), 'application/atom+xml', $build],
            'rdf' => [self::rdf($l, $posts), 'application/rdf+xml', $build],
            'rss' => [self::rss092($l, $posts), 'application/rss+xml', $build],
            default => [self::rss2($l, $self, $posts), 'application/rss+xml', $build],
        };
    }

    // ---- core sitemaps (wp-includes/sitemaps): an index of six sitemaps, then one per kind

    private static function sm(string $body): string
    {
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n$body\n";
    }

    private static function urlset(array $urls): string
    {
        $x = '';
        foreach ($urls as $u) {
            $x .= '<url><loc>'.$u['loc'].'</loc>'.(isset($u['lastmod']) ? '<lastmod>'.$u['lastmod'].'</lastmod>' : '').'</url>';
        }

        return self::sm('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'.$x.'</urlset>');
    }

    /** A sitemap by its file name, or null when WordPress has none of that name (404). */
    public static function sitemap(string $name): ?string
    {
        $ix = Site::ix();
        $s = Content::site();
        $origin = Content::origin();
        $byId = fn ($a, $b) => $a['id'] <=> $b['id'];
        $iso = fn (string $gmt) => str_replace(' ', 'T', $gmt).'+00:00';
        if ($name === 'wp-sitemap.xml') {
            $x = '';
            foreach (['posts-post-1', 'posts-page-1', 'taxonomies-category-1', 'taxonomies-post_tag-1', 'taxonomies-post_format-1', 'users-1'] as $n) {
                $x .= "<sitemap><loc>$origin/wp-sitemap-$n.xml</loc></sitemap>";
            }

            return self::sm('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'.$x.'</sitemapindex>');
        }
        if (! preg_match('/^wp-sitemap-(posts|taxonomies|users)-?([a-z_]*)-(\d+)\.xml$/', $name, $m) || $m[3] !== '1') {
            return null;
        }
        if ($m[1] === 'posts' && ($m[2] === 'post' || $m[2] === 'page')) {
            $list = $m[2] === 'post' ? $ix['posts'] : $ix['pages'];
            usort($list, $byId);
            $urls = array_map(fn ($p) => ['loc' => self::permalink($p), 'lastmod' => $iso($p['modifiedGmt'])], $list);
            if ($m[2] === 'page') {
                array_unshift($urls, ['loc' => "$origin/", 'lastmod' => $iso(self::newestPost())]);
            }

            return self::urlset($urls);
        }
        if ($m[1] === 'taxonomies' && in_array($m[2], ['category', 'post_tag', 'post_format'], true)) {
            $terms = array_values(array_filter($s['terms'], fn ($t) => $t['taxonomy'] === $m[2] && $t['count'] > 0));
            usort($terms, $byId);

            return self::urlset(array_map(fn ($t) => ['loc' => $origin.$t['path']], $terms));
        }
        if ($m[1] === 'users') {
            $authors = array_values(array_filter($s['authors'], fn ($a) => $a['posts'] > 0));
            usort($authors, $byId);

            return self::urlset(array_map(fn ($a) => ['loc' => $origin.$a['path']], $authors));
        }

        return null;
    }

    public static function robots(): string
    {
        return "User-agent: *\nDisallow: /wp-admin/\nAllow: /wp-admin/admin-ajax.php\n\nSitemap: ".Content::origin()."/wp-sitemap.xml\n";
    }
}
