<?php

namespace App\Wp;

/**
 * The inline stylesheets of a page, in the order WordPress prints them: WordPress's and the theme's own CSS, read from the pinned
 * files in public/ (never committed) and from the export's style handles. GPL-2.0-or-later, see LICENSE.
 */
final class Styles
{
    /** Block styles WordPress prints for the widgets' blocks first, then the content's: each is the block's own file. */
    private const BLOCKS = ['archives', 'categories', 'heading', 'latest-comments', 'latest-posts', 'search', 'group'];

    private static function read(string $p): string
    {
        $f = public_path($p);

        return is_file($f) ? trim((string) file_get_contents($f)) : '';
    }

    private static ?array $blocks = null;

    private static function blockStyles(): array
    {
        if (self::$blocks !== null) {
            return self::$blocks;
        }
        $dir = public_path('wp-includes/blocks');
        $all = is_dir($dir) ? array_values(array_filter(scandir($dir), fn ($b) => $b[0] !== '.' && is_file("$dir/$b/style.min.css"))) : [];
        $rest = array_values(array_diff($all, self::BLOCKS));
        sort($rest, SORT_STRING);
        $order = array_values(array_filter([...self::BLOCKS, ...$rest], fn ($b) => in_array($b, $all, true)));

        return self::$blocks = array_map(fn ($b) => ['id' => "wp-block-$b", 'css' => self::read("wp-includes/blocks/$b/style.min.css")], $order);
    }

    /** @return list<array{id: string, css: string}> */
    public static function of(array $r): array
    {
        $st = Content::site()['styles'] ?? [];
        // WordPress adds a block's global rules when the block is on the page; they only match that block, so every page gets all
        $blockGlobal = implode('', array_map(fn ($b) => $b['css'], $st['blocks'] ?? []));
        $inline = fn (string $h) => $st['handles'][$h]['inline'] ?? '';
        $out = [
            ['id' => 'wp-img-auto-sizes-contain', 'css' => $inline('wp-img-auto-sizes-contain')],
            ['id' => 'wp-emoji-styles', 'css' => $inline('wp-emoji-styles')],
            ['id' => 'wp-block-library', 'css' => self::read('wp-includes/css/dist/block-library/common.min.css')],
            ...self::blockStyles(),
            ['id' => 'classic-theme-styles', 'css' => self::read('wp-includes/css/classic-themes.min.css')],
            ['id' => 'global-styles', 'css' => ($st['global'] ?? $inline('global-styles')).($blockGlobal !== '' ? "\n$blockGlobal" : '')],
        ];
        // the layout rules WordPress generated for the blocks of the posts this page shows in full
        $shown = match ($r['kind']) {
            'single' => [$r['post']],
            'list' => array_filter(Resolver::listOf($r['listing']), fn ($p) => $p['format'] === 'aside' || $p['format'] === 'status'),
            default => [],
        };
        $supports = implode('', array_map(fn ($p) => $p['blockCss'] ?? '', $shown));
        if ($supports !== '') {
            $out[] = ['id' => 'core-block-supports', 'css' => $supports];
        }

        return array_values(array_filter($out, fn ($x) => $x['css'] !== ''));
    }
}
