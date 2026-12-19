<?php

namespace App\Wp;

/**
 * The <title>, the head links and the body classes of each kind of page, as WordPress and the theme write them (body_class(),
 * feed_links(), feed_links_extra(), rel_canonical(), wp_shortlink_wp_head()). GPL-2.0-or-later, see LICENSE.
 */
final class Head
{
    public const ENDASH = '–';

    private const RAQUO = '»';

    private const COMMON = 'wp-embed-responsive wp-theme-twentytwentyone is-light-theme no-js';

    public static function decode(string $s): string
    {
        return html_entity_decode($s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }

    /** The plain title of a listing, as the archive's document title names it. */
    public static function listingName(array $l): string
    {
        return match ($l['kind']) {
            'term' => $l['term']['name'],
            'author' => $l['author']['displayName'],
            'date' => ($l['d'] ?? null) ? Dates::date("{$l['y']}-{$l['m']}-{$l['d']}") : (($l['m'] ?? null) ? Dates::month($l['y'], $l['m']) : $l['y']),
            'search' => 'Search Results for “'.$l['q'].'”',
            default => '',
        };
    }

    /** PHP's urlencode() as WordPress applies it to search words in links: a space as "+". */
    public static function searchSlug(string $q): string
    {
        return str_replace('%20', '+', rawurlencode($q));
    }

    /** @return array{title: string, links: list<array>, bodyClass: string} */
    public static function of(array $r): array
    {
        $origin = Content::origin();
        $s = Content::site()['site'];
        $name = $s['name'];
        $base = [
            ['rel' => 'alternate', 'type' => 'application/rss+xml', 'title' => "$name ".self::RAQUO.' Feed', 'href' => "$origin/feed/"],
            ['rel' => 'alternate', 'type' => 'application/rss+xml', 'title' => "$name ".self::RAQUO.' Comments Feed', 'href' => "$origin/comments/feed/"],
        ];
        if ($r['kind'] === 'single') {
            $p = $r['post'];
            // wp_get_document_title() of the single view, as the export read it; a later page of a split post adds " – Page n"
            $doc = self::decode(($p['titleDoc'] ?? '') !== '' ? $p['titleDoc'] : strip_tags($p['title']));
            $title = $r['page'] > 1
                ? preg_replace('/ '.self::ENDASH.' '.preg_quote($name, '/').'$/u', ' '.self::ENDASH.' Page '.$r['page'].' '.self::ENDASH.' '.$name, $doc)
                : $doc;
            $links = $base;
            if ($p['commentStatus'] === 'open' || $p['commentCount'] > 0) {
                $links[] = ['rel' => 'alternate', 'type' => 'application/rss+xml', 'title' => "$name ".self::RAQUO.' '.self::decode(strip_tags($p['title'])).' Comments Feed', 'href' => $origin.$p['path'].'feed/'];
            }
            $links[] = ['rel' => 'canonical', 'href' => $origin.$p['path'].($r['page'] > 1 ? $r['page'].'/' : '')];
            $links[] = ['rel' => 'shortlink', 'href' => "$origin/?p={$p['id']}"];

            return ['title' => $title, 'links' => $links, 'bodyClass' => self::singleBody($p)];
        }
        if ($r['kind'] === 'list') {
            $l = $r['listing'];
            $paged = $r['paged'] > 1 ? ' '.self::ENDASH.' Page '.$r['paged'] : '';
            $links = $base;
            $feedTitle = match ($l['kind']) {
                'term' => $l['term']['name'].' '.match ($l['term']['taxonomy']) {
                    'category' => 'Category',
                    'post_tag' => 'Tag',
                    default => 'Format',
                }.' Feed',
                'author' => 'Posts by '.$l['author']['displayName'].' Feed',
                'search' => 'Search Results for “'.$l['q'].'” Feed',
                default => '',
            };
            if ($feedTitle !== '') {
                $href = match ($l['kind']) {
                    'term' => $origin.$l['term']['path'].'feed/',
                    'author' => $origin.$l['author']['path'].'feed/',
                    default => "$origin/search/".($l['q'] !== '' ? self::searchSlug($l['q']).'/' : '').'feed/rss2/',
                };
                $links[] = ['rel' => 'alternate', 'type' => 'application/rss+xml', 'title' => "$name ".self::RAQUO." $feedTitle", 'href' => $href];
            }
            $title = $l['kind'] === 'home'
                ? $name.$paged.' '.self::ENDASH.' '.$s['description']
                : self::listingName($l).$paged.' '.self::ENDASH.' '.$name;

            return ['title' => $title, 'links' => $links, 'bodyClass' => self::listBody($r)];
        }

        return ['title' => 'Page not found '.self::ENDASH.' '.$name, 'links' => $base, 'bodyClass' => 'error404 '.self::COMMON.' hfeed has-main-navigation'];
    }

    private static function singleBody(array $p): string
    {
        if ($p['type'] === 'page') {
            $hasKids = (bool) array_filter(Site::ix()['pages'], fn ($x) => $x['parent'] === $p['id']);
            $c = ['wp-singular', 'page-template-default', 'page', "page-id-{$p['id']}"];
            if ($p['parent']) {
                array_push($c, 'page-child', "parent-pageid-{$p['parent']}");
            }
            if ($hasKids) {
                $c[] = 'page-parent';
            }

            return implode(' ', $c).' '.self::COMMON.' singular has-main-navigation';
        }
        $c = ['wp-singular', 'post-template-default', 'single', 'single-post', "postid-{$p['id']}", "single-format-{$p['format']}"];
        if ($p['protected']) {
            $c[] = 'post-password-required';
        }

        return implode(' ', $c).' '.self::COMMON.' singular has-main-navigation';
    }

    private static function listBody(array $r): string
    {
        $l = $r['listing'];
        $paged = $r['paged'] > 1;
        $c = [];
        if ($l['kind'] === 'home') {
            array_push($c, 'home', 'blog');
        } elseif ($l['kind'] === 'search') {
            array_push($c, 'search', count(Resolver::listOf($l)) ? 'search-results' : 'search-no-results');
        } else {
            $c[] = 'archive';
            if ($l['kind'] === 'term') {
                $t = $l['term'];
                if ($t['taxonomy'] === 'category') {
                    array_push($c, 'category', "category-{$t['slug']}", "category-{$t['id']}");
                } elseif ($t['taxonomy'] === 'post_tag') {
                    array_push($c, 'tag', "tag-{$t['slug']}", "tag-{$t['id']}");
                } else {
                    array_push($c, 'tax-post_format', "term-{$t['slug']}", "term-{$t['id']}");
                }
            } elseif ($l['kind'] === 'author') {
                array_push($c, 'author', "author-{$l['author']['nicename']}", "author-{$l['author']['id']}");
            } else {
                $c[] = 'date';
            }
        }
        if ($paged) {
            $c[] = 'paged';
        }
        $c[] = 'wp-embed-responsive';
        if ($paged) {
            $kind = match (true) {
                $l['kind'] === 'home' => 'paged',
                $l['kind'] === 'search' => 'search-paged',
                $l['kind'] === 'date' => 'date-paged',
                $l['kind'] === 'author' => 'author-paged',
                $l['term']['taxonomy'] === 'category' => 'category-paged',
                $l['term']['taxonomy'] === 'post_tag' => 'tag-paged',
                default => 'tax-post_format-paged',
            };
            $c[] = "$kind-{$r['paged']}";
        }

        return implode(' ', $c).' '.str_replace('wp-embed-responsive ', '', self::COMMON).' hfeed has-main-navigation';
    }
}
