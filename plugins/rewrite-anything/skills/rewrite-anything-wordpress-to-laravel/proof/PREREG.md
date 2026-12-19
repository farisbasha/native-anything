# Pre-registration: wordpress-to-laravel

Written 19 December 2026, **before any line of the port exists**, and committed on its own. After the port starts, the sections
above "Amendments" are not edited; changes go in "Amendments" with their date and reason.

## Application

The original is the one `wordpress-to-nextjs` proved, unchanged, byte for byte: the same pins, the same build, the same five
setup changes, the same address list and the same states. Nothing of it is copied here; this pack's proof folders call its files.

- Repository: https://github.com/WordPress/WordPress, release 7.2.0, run as the official image `wordpress:7.2.0-php8.3-apache` pinned
  by digest, with the content of https://github.com/WordPress/theme-test-data at commit `b47acf980696897936265182cb684dca648476c7`
  (`themeunittestdata.wordpress.xml`, SHA-256 checked) and the theme Twenty Twenty-One 2.9 (zip, SHA-256 checked).
- Commit: content `b47acf980696897936265182cb684dca648476c7`; every pin (images by digest, theme, importer, content, uploads) is in
  [packs/wordpress-to-nextjs/examples/theme-unit-test/pins.env](../../wordpress-to-nextjs/examples/theme-unit-test/pins.env).
- Licence: GPL-2.0-or-later (WordPress, the theme, the importer); the test content has no licence file. None of it is committed: it is
  fetched at its pins when a proof runs. The port reproduces the theme's markup and is GPL-2.0-or-later like the Next.js port
  (`examples/theme-unit-test/port/LICENSE`); this pack's other files are MIT.
- What it is and who uses it: WordPress runs a large part of the web; the Theme Unit Test content is the data set theme authors use
  to test every template; Twenty Twenty-One is one of WordPress's own default themes (200,000 active installations on 17 December).
- Size: 58 posts, 21 pages, 68 categories, 110 tags, 33 comments, 37 media files; **1,272 addresses** and **27 page states**.
- Candidates you looked at and why you did not use them: a second WordPress site (Twenty Twenty-Five, a block theme): not before this
  pair is proven on the site whose every address and state is already pinned and self-checked; reusing it means the only new thing
  under test is the Laravel port.

How the original was chosen, built and self-checked is in
[packs/wordpress-to-nextjs/examples/theme-unit-test/PREREG.md](../../wordpress-to-nextjs/examples/theme-unit-test/PREREG.md)
(sections Application, Setup, and the two builds of run 50010710780). Its tagline "A WordPress site moved to Next.js" is part of the
pinned setup and of every address's answer; it stays.

**What was available before this port** (so the first-run numbers below are not those of an independent attempt): the
`wordpress-to-nextjs` pack, its port log and rules, and its Next.js port (our own code, GPL-2.0-or-later), which already answers all
1,272 addresses and 54 web results like the original. This port is written in PHP and Blade from the theme's PHP templates, the
content export and that pack's rules; where it follows the Next.js port's logic (address resolution, feeds, search), the port log
says so.

## Proof kind and setup

- Kind: **web and api**, the two surfaces of the pack (`verified` needs a passing ledger entry of each).

### Three decisions

**Target: Laravel 13 (13.48) with Blade, on PHP 8.3, served by Apache with mod_php** (the official image `php:8.3-apache`, pinned by
digest `sha256:fbaa7a681182819711b6b1966fd9a080aad83071e8fcd6a440da35ae6833edea` on `mirror.gcr.io`). This is the move for a PHP team
that leaves WordPress and keeps PHP: the same language, the same kind of host. WordPress's official image is built on the same
`php:8.3-apache` family, so the web server's own behaviour (gzip and `Vary: Accept-Encoding` from Debian's mod_deflate types,
`Accept-Ranges`, `ETag` and `Last-Modified` on media files) is the same by construction and not something the port has to imitate.
What the port must control is Laravel's own layer, which differs from WordPress by default (measured in the Laravel packs:
`stacks/laravel/ARRIVING.md`, `packs/symfony-to-laravel/mappings/http.md`, `packs/codeigniter-to-laravel/mappings/runtime.md`):

- Symfony's header bag adds `Cache-Control: no-cache, private` to every answer that has none; WordPress sends none on 1,141 of the
  1,272 answers;
- Laravel's `web` middleware group sets a session cookie and an `XSRF-TOKEN` cookie; WordPress sets no cookie on any of them;
- `redirect()` answers 302 with an HTML body; WordPress answers 301 with an empty body;
- Laravel's router and its stock `.htaccess` drop the trailing slash; WordPress answers a permalink with and without it differently
  (200 against 301);
- WordPress sends `nocache_headers()` (`Cache-Control: no-cache, must-revalidate, max-age=0, no-store, private` and an `Expires` in
  1984) on its 404 answers, on redirects it guessed from a 404, and on everything about a password-protected post.

These are set by the port's own middleware and response code, not by the web server. Not chosen: `php artisan serve` or `php -S`
(the server the Symfony and CodeIgniter proofs use): no compression, so the port would have to fake `Vary: Accept-Encoding` without
varying; Laravel Octane: a second runtime to explain for a site that changes only when someone publishes.

**Content: the export, compiled into a PHP file; no database.** The same export as `wordpress-to-nextjs`
(`snippets/wp-export.php`, run by that pack's `prepare-port.sh` against a fresh build of the original), and the same uploads, theme
stylesheet and core block stylesheets. The port compiles `content/content.json` once into a PHP array (OPcache keeps it in memory),
because the site changes only when content is exported again. WordPress is switched off after the move. A Laravel port that keeps
WordPress's MySQL tables through Eloquent models is a later pack (it needs a database in both proofs and changes nothing that is
compared here).

**Theme: Twenty Twenty-One 2.9's PHP templates as Blade views.** `header.php`, `footer.php`, `template-parts/*`, `comments.php`,
`404.php`, `search.php`, the post format excerpt parts, the theme's SVG icons and its menu walker, written as Blade with the markup
the theme prints. Feeds and sitemaps are written as PHP strings, byte for byte as `wp-includes/feed-*.php` and the core sitemaps
(rule `feeds.01` of `wordpress-to-nextjs`), not as Blade views: Blade trims a view's leading whitespace (`setup.06`).

### Setup

Exactly the original's setup (the five setup changes, comments closed, avatars off, frozen clock-stamped dates, the gallery without
shuffle, unique term names; `WP_HTTP_BLOCK_EXTERNAL`), from that pack's `site.sh`. The port keeps the original's address
(`http://127.0.0.1:18110`) as its site address, as a real move keeps the domain; in the API proof it listens on 18111 and still
writes `http://127.0.0.1:18110` in every link and `Location`. In the web proof each side is captured alone on 18110.

All building and running is on GitHub-hosted runners (Docker available there), never on a maintainer's machine.

## What will be compared

### The addresses (API proof)

All **1,272 addresses** of
[urls.json](../../wordpress-to-nextjs/examples/theme-unit-test/urls.json) (made by that pack's `crawl.mjs`: every link, every media
file a page loads, every sitemap address, every redirect target, the old-address variants), one plain `GET` each, redirects not
followed, the original as the reference and a second run of the original as the noise floor. The config is that pack's
`addresses.api.json` with the second side named `laravel` instead of `nextjs` and the title changed, nothing else: written by
`examples/theme-unit-test/api-config.mjs` of this pack from that file, and the same `page-facts.mjs` (called at its path in the
`wordpress-to-nextjs` pack).

| Kind | Count | Statuses |
|---|---|---|
| posts (permalink, without the slash, by slug alone, under a wrong date) | 169 | 56 × 200, 56 × 301, 57 × 404 |
| addresses under a post (attachments, the second page of a split post) | 28 | 5 × 200, 23 × 301 |
| pages and other root addresses | 104 | 24 × 200, 79 × 301, 1 × 404 |
| blog index and its pages | 9 | 7 × 200, 2 × 404 |
| category, tag, post format and author archives with their pages | 210 | 208 × 200, 2 × 404 |
| date archives | 38 | 35 × 200, 2 × 301, 1 × 404 |
| feeds (RSS 2, RSS 0.92, RDF, Atom; posts and comments) | 216 | 216 × 200 |
| sitemaps | 12 | 7 × 200, 1 × 301, 4 × 404 |
| search | 2 | 1 × 200, 1 × 404 |
| query-string variants (`?p=`, `?cat=`, `?s=`, ...) | 323 | 18 × 200, 303 × 301, 2 × 404 |
| media files | 161 | 161 × 200 |
| **total** | **1,272** | 738 × 200, 464 × 301, 70 × 404 |

Each address on: the status; the body (HTML reduced to its facts, feeds and sitemaps whole minus `<generator>`, media by hash, as in
that pack's PREREG.md, "How each address is compared"); and every behaviour header of `rwa prove api` since #502 and #645
(`docs/trust/comparator-api-headers.md`): `Content-Type`, `Location`, `Set-Cookie`, `Cache-Control`, `Expires`, `Pragma`, `Vary`,
`Accept-Ranges` and the others of that list. What the original sends of them, read from the noise run of the API ledger run
[50352047504](https://github.com/farisbasha/rewrite-anything/actions/runs/50352047504) (the original against itself: identical on
all 1,272):

| Answer | Count | `Cache-Control`, `Expires` | `Vary` | `Accept-Ranges` |
|---|---|---|---|---|
| 200 HTML, RSS, sitemap XML, robots.txt | 567 | none | `Accept-Encoding` | none |
| 200 HTML and RSS of the password-protected post | 2 | `no-cache, must-revalidate, max-age=0, no-store, private`, 1984 | `Accept-Encoding` | none |
| 200 Atom and RDF feeds | 8 | none | none | none |
| 200 media files | 161 | none | none | `bytes` |
| 301 | 405 | none | none | none |
| 301 guessed from a 404, or to the password-protected post | 59 | as above, 1984 | none | none |
| 404 | 70 | as above, 1984 | none | none |

No answer sets a cookie. `Link` (WordPress's REST API discovery), `X-Redirect-By`, `ETag` and `Last-Modified` are not compared by
the judge.

### The pages (web proof)

The **27 states at two viewports** (phone 384 × 762 at 2.8125x, desktop 1280 × 900), 54 results, of
[flow.json](../../wordpress-to-nextjs/examples/theme-unit-test/flow.json), used at its path, unchanged:

| State | Address | What it shows |
|---|---|---|
| home | `/` | blog index, page 1, the sticky post first |
| home-page-2 | `/page/2/` | blog index, page 2 |
| home-last-page | `/page/6/` | last page of the index |
| post-markup | `/2013/01/11/markup-html-tags-and-formatting/` | headings, lists, tables, code, quotes |
| post-featured-image | `/2012/03/15/template-featured-image-horizontal/` | a featured image |
| post-image-alignment | `/2013/01/10/markup-image-alignment/` | aligned images with captions |
| post-gallery | `/2010/09/10/post-format-gallery/` | `[gallery]` |
| post-blocks-cover | `/2018/11/03/block-cover/` | cover and columns blocks |
| post-spacing-presets | `/2023/01/16/wp-6-1-spacing-presets/` | block layout containers |
| post-comments | `/2012/01/03/template-comments/#comments` | threaded comments, read-only |
| post-meta-footer | `/2009/07/02/edge-case-many-categories/#colophon` | post footer and site footer |
| post-paginated-2 | `/2012/01/08/template-paginated/2/` | second page of a split post |
| post-password | `/2012/01/04/template-password-protected/` | the password form |
| post-no-title | `/2009/09/05/edge-case-no-title/` | a post without a title |
| page-about | `/about/` | a page |
| page-child | `/level-1/level-2/level-3/` | a child page three levels down |
| category | `/category/markup/` | category archive |
| category-page-2 | `/category/classic/page/2/` | category archive, page 2 |
| category-child | `/category/parent-category/child-category-03/` | child category archive |
| tag | `/tag/content-2/` | tag archive |
| date-month | `/2012/01/` | month archive |
| author | `/author/themedemos/` | author archive |
| post-format | `/type/aside/` | post format archive |
| search | `/?s=lorem` | search results |
| search-none | `/?s=zzzzzz` | search without results |
| not-found | `/no-such-page/` | the 404 page |
| menu-open | `/` | the menu button (phone) or the first submenu toggle (desktop) clicked |

Captured by `scripts/web-proof/capture.sh`, judged by the structure check (default same-browser tolerances) and the pixel check
(budget = the noise floor of the original: 0 px, 54 of 54 against its second capture and its second build in run 50010710780), and
the page check for console errors (`pageChecks.console`).

## Planted defects

Written before the port. Each is put alone into a copy of the finished port and judged on GitHub-hosted runners: the API ones by
`scripts/api-proof/mutants.mjs` (`rig/mutants.json`), the web ones by the web seeded-defects workflow (`mutants.sh`). Each must be
caught by the check named.

| # | Id | Defect | Must be caught by |
|---|---|---|---|
| 1 | broken-permalink | posts linked as `/<slug>/` instead of the dated address | API (facts: link targets) |
| 2 | missing-redirect | `/?p=<id>` answers 404 instead of 301 | API (status) |
| 3 | wrong-pagination | 9 posts per page instead of 10 | API (facts, `/page/7/`) and web (home-page-2, home-last-page) |
| 4 | missing-category | a post's second category dropped | API (facts of the post, archive, feed) and web (the post's state) |
| 5 | changed-menu | two items of the primary menu swapped | API (facts: link order) and web (menu-open, phone) |
| 6 | missing-feed-item | the oldest item of `/feed/` dropped | API (feed body) |
| 7 | wrong-date-format | `Y-m-d` instead of `F j, Y` on posts | API (facts: text) and web (pixels, structure) |
| 8 | lost-alt-text | `alt` emptied on images in content | API (facts: image alt) and web (structure: image names) |
| 9 | canonical-without-slash | canonical link without the slash | API (facts: head link) |
| 10 | feed-content-type | a feed served as `text/xml` | API (content type) |
| 11 | framework-cache-control | the middleware that removes Symfony's default `Cache-Control: no-cache, private` taken out | API (header `cache-control`, the 1,141 answers that have none) |
| 12 | session-cookies | Laravel's `web` middleware group (session and `XSRF-TOKEN` cookies) on the site's routes | API (cookies) |
| 13 | cacheable-404 | the 404 answer without `nocache_headers()` | API (headers `cache-control`, `expires` on the 70 404s) |
| 14 | redirect-302 | redirects answered with `redirect()`'s default status 302 | API (status, the 464 redirects) |
| 15 | trailing-slash-rule | the stock Laravel `.htaccess` rule that redirects an address without its trailing slash put back | API (status and `Location` of every 200 page) |
| 16 | no-compression | mod_deflate switched off in the port's web server | API (header `vary` on 569 answers) |
| 17 | escaped-title | the post title in the single view written with `{{ }}` instead of as HTML | API (facts: the title of "Markup: Title With Markup") |
| 18 | feed-whitespace | one tab lost in the RSS 2 item template | API (feed body, byte for byte) |

## Pass criteria

The application passes only if **both** proofs pass on `main` in the hosted workflows, with no waiver, no ignore rule and no
hand-typed tolerance:

- **API:** every address of `urls.json` gives no finding at any severity (`failOn: any`), with the header comparison of #502 and
  #645 as it is on `main`; the noise floor is the original against itself.
- **Web:** every one of the 54 results passes structure (default same-browser tolerances) and pixels (budget = the noise floor of the
  original, 0 px if clean), and the port reports no console error the original does not.
- **The 18 planted defects** are each caught by the check named above.

Rules for the port: written from the pack files named above, the theme's files as documentation and the content export, never from
a capture's or a finding's values for one address or state. The numbers of the **first complete hosted run** of each proof are kept
as they are, before any fix. Every place where the packs were wrong or silent is logged in `proof/PORT-LOG.md`; a fix after the first
run is allowed and logged with what it fixed. No change to a comparator, a tolerance, the flow, `urls.json`, the requests or
normalisers of the config, `page-facts.mjs` or this list of states after the port starts.

## Not compared

- Everything `wordpress-to-nextjs`'s PREREG.md lists under "Not compared": WordPress's own application (`/wp-admin/`,
  `/wp-login.php`, `/wp-json/`, `/xmlrpc.php`, ...), `/favicon.ico`, links with a version or oEmbed query string, media sizes no page
  shows; anything after the first paint (scrolling, hover, focus, the dark-mode switch), the submit of the password form, a Query
  Loop's own page numbers, third-party embeds, editing content, other browsers, performance.
- Headers the judge does not compare: `Link` (REST API discovery, gone with the REST API), `X-Redirect-By`, `X-Pingback`, `ETag`,
  `Last-Modified`, `Server`, `X-Powered-By`, `Date`. Conditional requests (`If-Modified-Since`, 304) are not requested.
- Requests other than `GET` (every address is a public page); a `HEAD` request.
- The Laravel application's own artisan commands, logs and caches.

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->
