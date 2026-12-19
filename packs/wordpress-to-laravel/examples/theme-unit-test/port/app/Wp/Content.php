<?php

namespace App\Wp;

/**
 * The site's content, read from the export WordPress wrote once (packs/wordpress-to-nextjs/snippets/wp-export.php): content/
 * content.json, compiled by `php artisan wp:compile` into bootstrap/cache/content.php. Nothing here talks to WordPress.
 * GPL-2.0-or-later, see LICENSE.
 */
final class Content
{
    private static ?array $site = null;

    /** The address the site answers at: the original's, as a real move keeps the domain. */
    public static function origin(): string
    {
        return rtrim((string) config('app.url'), '/');
    }

    public static function url(string $path): string
    {
        return self::origin().$path;
    }

    private static function jsonPath(): string
    {
        return (string) (getenv('RWA_CONTENT_DIR') ?: base_path('content')).'/content.json';
    }

    private static function compiledPath(): string
    {
        return base_path('bootstrap/cache/content.php');
    }

    /** The export as nested arrays, with the `{{origin}}` placeholder the export wrote replaced by this site's address. */
    public static function site(): array
    {
        if (self::$site !== null) {
            return self::$site;
        }
        $compiled = self::compiledPath();
        if (is_file($compiled)) {
            return self::$site = require $compiled;
        }

        return self::$site = self::decode();
    }

    private static function decode(): array
    {
        $raw = file_get_contents(self::jsonPath());
        if ($raw === false) {
            throw new \RuntimeException('content/content.json is missing: run prepare-port.sh first');
        }

        return json_decode(str_replace('{{origin}}', self::origin(), $raw), true, 512, JSON_THROW_ON_ERROR);
    }

    /** Writes bootstrap/cache/content.php; returns the number of posts and pages. */
    public static function compile(): int
    {
        $site = self::decode();
        file_put_contents(self::compiledPath(), "<?php\n\nreturn ".var_export($site, true).";\n");
        self::$site = $site;

        return count($site['posts']);
    }
}
