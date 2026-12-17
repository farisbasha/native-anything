# Port log: Symfony Demo application to Laravel 13

Written while porting, 17 December 2026. Every place where this pack (as merged with the pre-registration, #344) was wrong or
silent, in the order it was found, with what showed it and the fix. The pack's rules (`mappings/`) are written from this log.

## How the port was checked while it was written

A local loop on the maintainer's Mac, not a proof: both applications on PHP 8.3 (Herd) with the clock frozen by `libfaketime`,
behind a small proxy that sends `Host: demo.test` as the rig does, each started on a fresh copy of its data before every pass.
The pre-registered request list was replayed on each side with rwa's own replay engine and every response kept whole (status,
every header, every `Set-Cookie`, the body); a script compared them with what the judge compares, masking only what the judge
masks (the "Show code" text, the delete token, cookie values). It is a development aid: the numbers that count are the hosted
proofs.

| Pass | Requests that matched (of 135) | What the pass fixed |
| --- | --- | --- |
| first complete pass | **29** | (kept as it was, before any fix) |
| 2 | 30 | log 1 to 3 |
| 3 | 91 | log 4 to 6 |
| 4 | 117 | log 7 to 10 |
| 5 | **135** | log 11 to 13 |

## Findings

| # | Where | What the pack did not say | Seen as | Fix (file) |
| --- | --- | --- | --- | --- |
| 1 | pages | Laravel's `.env` of a fresh skeleton picks the database session driver | 500 on every page | settings in `config/` only, no `.env` (`config/session.php`, `cache.php`, `queue.php`) |
| 2 | pages | Symfony writes `charset=UTF-8` on pages and `charset=utf-8` on redirects; Laravel's views answer `utf-8` | `content-type` on 100 pages | `CacheHeaders` middleware |
| 3 | templates | Blade ignores a directive glued to a word (`application@show`) | the title printed `@show` | `@yield('title', ...)` |
| 4 | templates | **Laravel left-trims every rendered view**; Twig keeps an included template's leading indentation | indentation off by 4 to 8 spaces on every page | `App\View\KeepWhitespaceEngine` (no trim except before a page's doctype) |
| 5 | templates | Blade **executes** a layout's default section even when the child overrides it; Twig does not | the homepage, which has no header, still read the security token: `cache-control` private; the default body would have consumed the flash messages | `@if (array_key_exists('header', $__env->getSections()))` in `base.blade.php`; `@hasSection` tests "non-empty", not "defined" |
| 6 | templates | `@parent` drops the newline after it, `{{ parent() }}` does not | one blank line short in 14 sidebars | a third newline after `@parent` |
| 7 | routes | Symfony's `_route_params` hold the path parameters; Laravel's route parameters also hold its defaults | `?smaxage=10` on every language link | `SetLocale` keeps only `parameterNames()` |
| 8 | routes | Symfony adds the request's `_locale` only to routes that have one | `/logout?_csrf_token=...&_locale=en` | `App\Support\Routes` |
| 9 | errors | Symfony renders an error page in a sub-request: no current route, and no controller source when it failed before a controller (routing, the logout check, the Live Component listener) | language links and the "Show code" panel on 9 error pages | `App\Http\Errors`, `Context::controllerRan` |
| 10 | templates | `is_rtl()` without an argument checks the DEFAULT locale; the Arabic pages are `dir="ltr"` with `class="rtl"` on the body | `dir="rtl"` | `is_rtl()` in `app/helpers.php` |
| 11 | templates | a Twig comment inside a loop still leaves its indentation (the comment and its newline go, the spaces before it stay) | flash messages 16 spaces short | `_flash_messages.blade.php` |
| 12 | errors | a 405 page also reads the session cookie for flash messages, though no route matched | `<div class="messages">` missing | `Errors` sets `hasPreviousSession` from the cookie |
| 13 | forms | Symfony's form writes the submitted values into the object BEFORE validating; the object is the signed-in user, so the header shows an unsaved, invalid name | header shows the old name on an invalid profile form | `UserController::edit` maps first, saves only when valid |
| 14 | console | artisan prints a command's exception on STDOUT, Symfony on STDERR, followed by the command's usage; Laravel's `OutputStyle` wraps `[OK]` blocks differently from `SymfonyStyle` | 7 of 10 command cases | `App\Console\Commands\SymfonyOutput` |

Findings 4, 5, 6 and 11 apply to any Twig to Blade port that must keep the HTML as it was; they are in the shared Laravel playbook
(`stacks/laravel/ARRIVING.md`) so the `nextjs-to-laravel` pack gets them too.

## What the port keeps from Symfony, and why

Laravel already depends on `symfony/translation`, `symfony/string`, `symfony/console` and `symfony/http-foundation`; the port
uses them where the original's output depends on them, instead of re-implementing them:

- `symfony/translation` (already in Laravel's vendor) formats the original's ICU XLIFF catalogues. Laravel's translator reads
  PHP and JSON files and has no ICU MessageFormat (`{count, plural, ...}` in 30 languages).
- `symfony/string`'s `AsciiSlugger` makes post slugs. `Str::slug()` differs on apostrophes and non-ASCII titles.
- `symfony/html-sanitizer` (added) cleans the Markdown output as the original's `sanitize_html` filter does.
- Symfony Console's `SymfonyStyle` and `Application::renderThrowable()` write the commands' output.

Not ported (the original's own front-end build, PREREG.md "Not counted"): the AssetMapper and Sass build. The port takes the
compiled `public/assets/` from the pinned build and writes the import map from its JSON files (`App\Support\ImportMap`).
Not ported: `app:list-users --send-to` (an e-mail report of the user table); no proof request uses it.
