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

## What I read

- The original at the pin: `src/` (controllers, entities, forms, voter, subscribers, commands, Twig extensions), `templates/`,
  `config/` (security, csrf, framework, routes, ux_icons, html_sanitizer), `translations/`, `importmap.php`.
- From its vendor tree, the parts whose output the port must reproduce: `SameOriginCsrfTokenManager`, `ImportMapRenderer` and
  `ImportMapGenerator`, UX Icons' `Icon` and `IconRenderer`, `LiveComponentHydrator::calculateChecksum`, `TranslatorTrait`,
  twig/markdown-extra, Symfony's `UrlGenerator` query encoding.
- From Laravel 13.48: `PhpEngine::evaluatePath`, `StartSession`, the Blade compiler's directives, `ViewServiceProvider`.
- In this repository: LANE-RULES.md, docs/web-proofs.md, docs/api-proofs.md, docs/api-mode.md, stacks/laravel, the pack path cards.

## Log

1. Laravel's `.env` of a fresh skeleton picks the database session driver: 500 on every page. Settings live in `config/`
   only, no `.env` (`config/session.php`, `cache.php`, `queue.php`).
2. Symfony writes `charset=UTF-8` on pages and `charset=utf-8` on redirects; Laravel's views answered `utf-8`: `content-type`
   differed on 100 of 135 requests. Fixed in the `CacheHeaders` middleware.
3. Blade ignores a directive glued to a word: `application@show` printed `@show` in the title. `@yield('title', ...)`.
4. Laravel left-trims every rendered view (`PhpEngine::evaluatePath`); Twig keeps an included template's leading
   indentation: every page was 4 to 8 spaces off. `App\View\KeepWhitespaceEngine`, which trims only before a doctype.
5. Blade executes a layout's default section even when the child overrides it: the homepage, which has no header, read the
   security token (`cache-control` private) and its default body would have consumed the flash messages. Fixed with
   `array_key_exists(..., $__env->getSections())`; `@hasSection` means "defined and not empty".
6. `@parent` drops the newline after it, `{{ parent() }}` does not: 14 sidebars one blank line short.
7. Laravel's route parameters include the route defaults: `?smaxage=10` on every language link. `parameterNames()` only.
8. Symfony adds the request's `_locale` only to routes that have one: `/logout?...&_locale=en`. Fixed in `Routes`.
9. Error pages render in a sub-request: no current route, and no controller source when the error came before a
   controller (routing, logout check, Live Component listener): 9 error pages differed. `Errors`, `Context::controllerRan`.
10. `is_rtl()` without an argument checks the DEFAULT locale: the Arabic pages are `dir="ltr"` with `class="rtl"`.
11. A Twig comment inside a loop keeps the indentation before it: flash messages 16 spaces short.
12. A 405 page still shows the flash block for a request with a session cookie, though no route matched.
13. The form writes submitted values into the signed-in user before validation: the header shows an unsaved, invalid name.
14. artisan prints a command's exception on STDOUT (Symfony: STDERR, then the usage line); Laravel's `OutputStyle` wraps
    `[OK]` blocks differently: 7 of 10 command cases differed. `App\Console\Commands\SymfonyOutput`.

15. The first complete local `rwa prove api` (original against port, matrix and noise run, 21 minutes on the Mac): 224 of
    227 items pass, 3 findings the response comparison could not see. Two high: every comment sent its notification twice;
    Laravel discovers listeners in `app/Listeners` and the provider registered the same one again (`->withEvents(discover:
    false)` in `bootstrap/app.php`).
16. Same run, one medium: an anonymous POST to a comment on an unknown post gets the sign-in redirect in the original and a
    404 in the port. The original resolves arguments in order and its first one is `#[CurrentUser] User $user`; the admin
    actions take the post first and answer 404. Measured on the original for four routes before the change. The comment action
    now loads its post after the user.
17. Same run, noise floor: one request (`jane-edit-flash`) differs between the original's own two runs. Two recordings of that
    response differ only in the delete token, and the `match:` capture masks it; the cause was found with entry 19.

18. First hosted API preview (run 50013730154, before entries 15 and 16 were fixed): 106 findings. Besides the 3 of the
    local run, every HTML page differed by one import map line: the original's AssetMapper build lists the Stimulus controllers
    in directory order, which on a runner's ext4 disk depends on that disk's hash seed. The judge builds the original in one
    job and the port's copy of the assets in another, so `controllers.js` got two hashes. Locally both came from one build.
    `build-original.sh` now builds in a tmpfs mounted at `/app`, the sources extracted in archive order. A change to how the
    original is built, not to the original or to what is compared.

19. Second hosted API preview (run 50020543664): 226 of 227 items pass, no counted finding; the verdict fails on one "candidate":
    `jane-edit-flash`, which also differs between the original's two runs (noise floor 2 of 135, both edit pages). A local run
    kept the whole bodies (a local build of rwa without the 4,000-character clip, not committed): only the delete token differs,
    and a third local run had no noise at all, so it is random. Cause: the built-in `tokens` normaliser replaces JWT-shaped text
    (`8+ chars . 8+ chars . more`) before captured values are masked, and the token's hex part has a random length, so a page
    becomes `<jwt>` in one run and `<delete_token_...>` in the other. Fixed in the proof config, recorded as deviation 1 in
    PREREG.md.

Passes of the local comparison after each group of fixes: 29, 30, 91, 117, 135 of 135 (table above).

## Turned into rules

- twig.01: from entry 4
- twig.02: from entry 5
- twig.03: from entry 5
- twig.04: from entry 6
- twig.05: from entry 11
- twig.07: from entry 3
- http.01: from entry 2
- http.04: from entry 12
- http.06: from entry 9
- routing.03: from entry 7
- routing.04: from entry 8
- forms.05: from entry 13
- console.01: from entry 14
- console.02: from entry 14
- events.02: from entry 15
- routing.09: from entry 16
- pre-port.06: from entry 18
- pre-port.07: from entry 19

The other rows of `mappings/` come from reading the original and checking each against its responses before writing the
code (the "What I read" list), not from a failure; their evidence is in `mappings/README.md`.

## Not turned into rules

- Entry 17: explained by entry 19.
- Entry 1 (the skeleton's `.env`): a property of a fresh Laravel skeleton, already in `stacks/laravel/ARRIVING.md` (setup.04
  asks for fixed settings).
- Entry 10 (`is_rtl()` without an argument): a quirk of this application's own Twig extension, kept as it is
  (`keep.*` covers keeping the original's quirks in general).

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
