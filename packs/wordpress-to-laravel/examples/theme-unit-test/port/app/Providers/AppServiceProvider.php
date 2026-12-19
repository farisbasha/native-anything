<?php

namespace App\Providers;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        // The views are written indented, one tag a line; the page they render has no whitespace between tags, as the markup
        // the theme prints between inline elements is exact (a space between a label and its input is a gap on screen). Each
        // line of a view is trimmed and the lines are joined at compile time; a space that belongs to the text is written
        // inside its line. Content (posts, comments) is echoed with {!! !!} and is not touched. Rule blade.01.
        Blade::precompiler(static function (string $view): string {
            $out = '';
            foreach (preg_split('/\R/', $view) as $line) {
                $t = trim($line, " \t");
                if ($t === '') {
                    continue;
                }
                // a directive after a word needs a separator (Blade reads `@endif@if` as one word); PHP drops the one newline
                // right after the closing tag a directive compiles to, so the newline adds nothing to the page
                if ($t[0] === '@' && preg_match('/[\w@]$/', $out)) {
                    $out .= "\n";
                }
                $out .= $t;
            }

            return $out;
        });
    }
}
