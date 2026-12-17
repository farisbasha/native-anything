<?php

namespace App\Support;

/**
 * Inline SVG icons, the port of Symfony UX Icons (`<twig:ux:icon name="tabler:home"/>`, config/packages/ux_icons.yaml).
 * The icon files are the original's local set (assets/icons/tabler/*.svg, copied from the pinned checkout at build time).
 * Output rules kept from the original: the file's own <svg> attributes first, then the configured defaults, then the call's
 * attributes, each later one replacing an earlier one in place; aria-hidden="true" unless the icon has a textual alternative;
 * child elements re-serialised as HTML (so `<path/>` becomes `<path></path>`).
 */
final class Icons
{
    private const DEFAULTS = ['fill' => 'currentColor', 'width' => '1.2em', 'height' => '1.2em', 'style' => 'position: relative; top: -2px;'];
    private const ALIASES = ['tabler:save-changes' => 'tabler:device-floppy'];

    /** @var array<string, array{0: string, 1: array<string, string>}> */
    private static array $cache = [];

    public static function render(string $name, array $attributes = []): string
    {
        $name = self::ALIASES[$name] ?? $name;
        [$inner, $own] = self::$cache[$name] ??= self::load($name);
        $attrs = array_merge($own, self::DEFAULTS, $attributes);
        if ([] === array_intersect(['aria-hidden', 'aria-label', 'aria-labelledby', 'title'], array_keys($attrs))) {
            $attrs['aria-hidden'] = 'true';
        }
        $html = '';
        foreach ($attrs as $k => $v) {
            if (false === $v) {
                continue;
            }
            if (true === $v && str_starts_with($k, 'aria-')) {
                $v = 'true';
            }
            $html .= ' '.$k;
            if (true !== $v) {
                $html .= '="'.htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8').'"';
            }
        }

        return '<svg'.$html.'>'.$inner.'</svg>';
    }

    /** @return array{0: string, 1: array<string, string>} */
    private static function load(string $name): array
    {
        [$set, $icon] = explode(':', $name, 2);
        $file = resource_path("icons/{$set}/{$icon}.svg");
        $doc = new \DOMDocument();
        $doc->preserveWhiteSpace = false;
        $doc->loadXML((string) file_get_contents($file));
        $svg = $doc->getElementsByTagName('svg')->item(0);
        $inner = '';
        foreach ($svg->childNodes as $node) {
            if ($node instanceof \DOMComment || $node instanceof \DOMText) {
                continue;
            }
            if ($node instanceof \DOMElement && 'script' === $node->nodeName) {
                continue;
            }
            $inner .= $doc->saveHTML($node);
        }
        $attrs = [];
        foreach ($svg->attributes as $a) {
            $attrs[$a->name] = $a->value;
        }

        return [$inner, $attrs];
    }
}
