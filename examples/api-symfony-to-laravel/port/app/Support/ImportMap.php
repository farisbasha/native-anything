<?php

namespace App\Support;

/**
 * The <script type="importmap"> block and its preloads, from the files AssetMapper compiled for the original
 * (public/assets/importmap.json and entrypoint.<name>.json, copied from the pinned checkout's build). The front-end build itself
 * is not ported (PREREG.md, "Not counted"); this class reproduces what Symfony's ImportMapRenderer writes from those files, in the
 * same order: the entrypoints and their eager imports first, marked for preloading, then the rest.
 */
final class ImportMap
{
    private const POLYFILL_URL = 'https://ga.jspm.io/npm:es-module-shims@1.10.0/dist/es-module-shims.js';
    private const POLYFILL_INTEGRITY = 'sha384-ie1x72Xck445i0j4SlNJ5W5iGeL3Dpa0zD48MZopgWsjNB/lt60SuG1iduZGNnJn';
    private const LOADER_JSON = "export default (async()=>await(await fetch('%s')).json())()";
    private const LOADER_CSS = "document.head.appendChild(Object.assign(document.createElement('link'),{rel:'stylesheet',href:'%s'}))";

    /** @param list<string> $entryPoints */
    public static function render(array $entryPoints): string
    {
        $raw = self::json('importmap.json');
        $final = [];
        foreach ($entryPoints as $entry) {
            foreach ([$entry, ...self::json("entrypoint.{$entry}.json")] as $import) {
                if (isset($final[$import]) || ! isset($raw[$import])) {
                    continue;
                }
                $final[$import] = $raw[$import] + ['preload' => true];
                unset($raw[$import]);
            }
        }
        $data = array_merge($final, $raw);

        $importMap = [];
        $preloads = [];
        $links = [];
        $polyfill = null;
        foreach ($data as $name => $d) {
            $path = $d['path'];
            if ('es-module-shims' === $name) {
                $polyfill = $path;
                continue;
            }
            $preload = $d['preload'] ?? false;
            if ('json' === $d['type']) {
                $importMap[$name] = 'data:application/javascript,'.str_replace('%', '%25', sprintf(self::LOADER_JSON, addslashes($path)));
                if ($preload) {
                    $links[$path] = 'fetch';
                }
            } elseif ('css' !== $d['type']) {
                $importMap[$name] = $path;
                if ($preload) {
                    $preloads[$path] = $path;
                }
            } elseif ($preload) {
                $links[$path] = 'style';
                $importMap[$name] = 'data:application/javascript,';
            } else {
                $importMap[$name] = 'data:application/javascript,'.str_replace('%', '%25', sprintf(self::LOADER_CSS, addslashes($path)));
            }
        }

        $out = '';
        foreach ($links as $url => $as) {
            if ('style' === $as) {
                $out .= "\n<link rel=\"stylesheet\" href=\"".self::attr($url).'">';
            }
        }
        $json = json_encode(['imports' => $importMap], JSON_THROW_ON_ERROR | JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG);
        $out .= "\n<script type=\"importmap\">\n{$json}\n</script>";
        $src = $polyfill ?? self::POLYFILL_URL;
        $attrs = $polyfill ? [] : ['crossorigin' => 'anonymous', 'integrity' => self::POLYFILL_INTEGRITY];
        $set = [];
        foreach ($attrs as $k => $v) {
            $set[] = sprintf("script.setAttribute('%s', '%s');", self::attr($k, ENT_NOQUOTES), self::attr($v, ENT_NOQUOTES));
        }
        $out .= "<script>\nif (!HTMLScriptElement.supports || !HTMLScriptElement.supports('importmap')) (function () {\n    const script = document.createElement('script');\n    script.src = '"
            .self::attr($src, ENT_NOQUOTES)."';\n    ".implode("\n    ", $set)."\n    document.head.appendChild(script);\n})();\n</script>";
        foreach ($preloads as $url) {
            $out .= "\n<link rel=\"modulepreload\" href=\"".self::attr($url).'">';
        }
        if ($entryPoints) {
            $out .= "\n<script type=\"module\">";
            foreach ($entryPoints as $e) {
                $out .= "import '".str_replace("'", "\\'", self::attr($e))."';";
            }
            $out .= '</script>';
        }

        return $out;
    }

    private static function attr(string $v, int $flags = ENT_COMPAT | ENT_SUBSTITUTE): string
    {
        $v = htmlspecialchars($v, $flags, 'UTF-8');

        return ENT_NOQUOTES & $flags ? addslashes($v) : $v;
    }

    private static array $cache = [];

    private static function json(string $file): array
    {
        return self::$cache[$file] ??= json_decode((string) file_get_contents(public_path("assets/{$file}")), true, 512, JSON_THROW_ON_ERROR);
    }
}
