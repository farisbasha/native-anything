<?php

namespace App\Ci;

use Illuminate\Support\Facades\DB;

/**
 * The state the original keeps on its CodeIgniter super object for one request: the URI segments, the settings
 * (Mdl_settings::load_settings), the language lines (set_language), the CSRF hash and the headers its controllers queue on
 * the output class (sent only when a page is displayed, never on a redirect or an error page).
 */
final class Ci
{
    /** @var array<int, string> 1-based, as CI_URI::$segments */
    public array $segments = [];

    public string $uriString = '';

    /** @var array<string, string> */
    public array $settings = [];

    /** @var array<string, string> */
    public array $lang = [];

    public string $csrfHash = '';

    /** @var list<string> header lines queued with CI_Output::set_header() */
    public array $outputHeaders = [];

    public ?Session $session = null;

    public ?FormValidation $validation = null;

    public static function get(): self
    {
        return app(self::class);
    }

    public function parseUri(string $pathInfo): void
    {
        $this->uriString = trim($pathInfo, '/');
        $this->segments = [];
        if ($this->uriString === '') {
            return;
        }
        foreach (explode('/', $this->uriString) as $segment) {
            $segment = trim($segment);
            if ($segment !== '') {
                $this->segments[count($this->segments) + 1] = $segment;
            }
        }
    }

    /** Mdl_settings::load_settings(): every row of ip_settings, then the version of the last applied migration. */
    public function loadSettings(): void
    {
        foreach (DB::select('SELECT * FROM `ip_settings`') as $row) {
            $this->settings[$row->setting_key] = $row->setting_value;
        }
        $version = DB::selectOne('SELECT SQL_CALC_FOUND_ROWS * FROM `ip_versions` '
            .'ORDER BY `ip_versions`.`version_date_applied` DESC, `ip_versions`.`version_file` DESC LIMIT 1');
        $this->settings['current_version'] = $version
            ? str_replace('.sql', '', mb_substr($version->version_file, mb_strpos($version->version_file, '_') + 1))
            : null;
    }

    public function setting(string $key, $default = '')
    {
        return (isset($this->settings[$key]) && $this->settings[$key] !== '') ? $this->settings[$key] : $default;
    }

    /**
     * set_language(): the original loads ip, form_validation (the framework's file), custom and gateway, each merged over
     * the previous ones. The files are the original's (resources/ci/language, taken from the built original).
     */
    public function loadLanguage(string $language = 'english'): void
    {
        $this->lang = [];
        foreach (['ip', 'form_validation', 'custom', 'gateway'] as $file) {
            $path = resource_path("ci/language/{$language}/{$file}_lang.php");
            if (is_file($path)) {
                $this->lang = array_merge($this->lang, self::includeLang($path));
            }
        }
    }

    private static function includeLang(string $path): array
    {
        defined('BASEPATH') || define('BASEPATH', base_path('vendor').'/');
        $lang = [];
        include $path;

        return $lang;
    }

    /** CI_Lang::line(): false when the line is missing. */
    public function line(string $line)
    {
        return $this->lang[$line] ?? false;
    }
}
