---
when: phase=scaffold|port|fix, area=http
level: must
check: G16
evidence: ../examples/theme-unit-test/port/
---
# Laravel as WordPress's server: routes, Blade, runtime

How the Laravel side of the move is set up so it can answer WordPress's addresses exactly. Measured with Laravel 13.48 on PHP 8.3
and Apache (`examples/theme-unit-test/port/`). The address, template, feed and export rules of `packs/wordpress-to-nextjs`
(`addresses.*`, `templates.*`, `feeds.*`, `export.*`) apply unchanged; this file holds what is Laravel's own.

| id | WordPress | Laravel | Why |
|---|---|---|---|
| routes.01 | one address grammar on the raw request: `/about/` 200, `/about` 301, `/%CE%B5/` and `/%ce%b5/` the same page, `?p=`, `/feed` without its slash | one catch-all route (`Route::get('/{any?}', ...)->where('any', '.*')`) and a resolver that reads `$request->server('REQUEST_URI')` | Laravel's router matches a path with the trailing slash dropped and the percent-encoding decoded: `/about` and `/about/` reach the same route. |
| routes.02 | `/index.php` answers 301 to `/` | resolve `/index.php` from the raw target too | Apache runs `public/index.php` for it; Laravel's request then reports the path `/` and would render the home page. |
| http.06 | no rule that drops a trailing slash | delete the "Redirect Trailing Slashes If Not A Folder" block of Laravel's stock `public/.htaccess`; keep only WordPress's front-controller rule | the stock rule answers `/about/` with a 308 to `/about`, the opposite of WordPress's 301. |
| http.07 | the redirect a controller returns | declare the action's return type as Symfony's `Response`, not `Illuminate\Http\Response` | `redirect()` returns a `RedirectResponse`, which is no `Illuminate\Http\Response`: a narrow return type turns it into a 500. |
| blade.01 | the theme's markup between inline elements is exact (`Published <time>`, a label next to its input) | write the views one tag a line and join the lines at compile time (`Blade::precompiler`, each line trimmed); a space that belongs to the text stays inside its line | whitespace between inline elements is a gap on screen; indenting a view must not change the page. |
| blade.02 | — | after joining, separate a directive from a preceding word or `@` with a newline (`@endif` then `@if`) | Blade reads `@endif@if` as one word and leaves `@if` uncompiled; PHP drops the newline right after the closing tag a directive becomes. |
| blade.03 | feeds and sitemaps byte for byte | write them as PHP strings, not as Blade views | Blade trims a view's leading whitespace (`stacks/laravel/ARRIVING.md` setup.06) and a feed's whitespace is compared. |
| runtime.01 | names sorted as the database's collation (categories, tags) | `Collator('en')` with strength `PRIMARY` (the `intl` extension, which `php:8.3-apache` does not include) | `sort()` and `strcasecmp()` order accented and non-Latin names by bytes. |
| runtime.02 | the export changes only when content is exported again | compile `content.json` into a PHP array once (`php artisan wp:compile`), served from OPcache | decoding a 5 MB JSON file on each of 1,272 requests is the slowest part of a request. |
