# WordPress to Next.js, Theme Unit Test site: pre-registration

Written 17 December 2026, **before any line of the port exists**. The original was built twice, crawled, captured (twice, at both
viewports) and asked every address of the list by `rwa prove api` against itself, to choose the states and the addresses and to check that
each can be reached and compared; nothing was ported and no Next.js code was run against it. Merged before the port starts; changed
afterwards only as a logged deviation ("Amendments", the last section).

## Application

- Repository: https://github.com/WordPress/WordPress (WordPress 7.2.0, run as the official image `wordpress:7.2.0-php8.3-apache` pinned by
  digest) with the content of https://github.com/WordPress/theme-test-data at commit b47acf980696897936265182cb684dca648476c7
  (`themeunittestdata.wordpress.xml`) and the theme https://wordpress.org/themes/twentytwentyone/ 2.9 (zip pinned by SHA-256).
- Licence: GPL-2.0-or-later (WordPress, the theme, the importer); the test content has no licence file. Not permissive: see the
  licence paragraph below. This pack is the one kind of pack that cannot have a permissive original, because WordPress itself is GPL;
  the inputs are fetched at their pins and never committed, and the port is our own MIT code.
- What it is and who uses it: WordPress runs a large part of the web; the Theme Unit Test content is the official data set theme
  authors use to test every template, and Twenty Twenty-One is one of WordPress's own default themes.
- Size: 58 posts, 21 pages, 68 categories, 110 tags, 33 comments, 37 media files; 1,272 addresses and 27 page states (below).
- Candidates you looked at and why you did not use them: Twenty Twenty-Five (block theme, the second proof of this pack), Twenty
  Seventeen (classic, more installs, four years older), Astra (classic, a million installs; not examined: a commercial theme family with
  its own page builder), a real site's open content export (none found with
  a licence that allows committing it either).

| Part | Pin | Licence | In this repository |
|---|---|---|---|
| WordPress 7.2.0, PHP 8.3, Apache | image `wordpress:7.2.0-php8.3-apache` by digest | GPL-2.0-or-later | no, pulled at run time |
| MariaDB 11.8 | image by digest | GPL-2.0 | no |
| WP-CLI 3.0.1 | image `wordpress:cli-3.0.1-php8.3` by digest | MIT | no |
| Twenty Twenty-One 2.9 | wordpress.org zip, SHA-256 checked | GPL-2.0-or-later | no |
| WordPress Importer 0.9.7 | wordpress.org zip, SHA-256 checked; used during the build, removed after it | GPL-2.0-or-later | no |
| Theme Unit Test data | `WordPress/theme-test-data` at `b47acf980696897936265182cb684dca648476c7`, `themeunittestdata.wordpress.xml`, SHA-256 checked | no licence file | no |
| its 37 media files | fetched by the importer from their WordPress.com addresses | as above | no |

Every pin is in [pins.env](pins.env). The images are pulled from `mirror.gcr.io` (Google's mirror of Docker Hub's official images; the first
build box could not reach Docker Hub's token service on 17 December, so the digests were read from the mirror). [site.sh](site.sh) builds and
serves the site; [build-original.sh](build-original.sh) and [start-original.sh](start-original.sh) are the two entry points of the web
proof. The build fails when the importer cannot fetch a media file, and when `wp-content/uploads` (the 37 media files and the sizes
WordPress makes of them, 173 files) differs from the pinned SHA-256 of their list.

**Licences, stated once.** WordPress, the theme and the importer are GPL; the test content has no licence. None of them is copied into this
repository: they are fetched at their pins when a proof runs, as the other proofs fetch their originals. The port is our own code (MIT).
Two things the port needs at build time come from those inputs and are therefore not committed either: the theme's stylesheet (with
WordPress's block stylesheets), and the content export, which the port's build writes from the running original. In a real move the export
is run once and committed with the new application; here it is regenerated at each build because the test content has no
licence that would allow committing it. The port reads the export as data; no WordPress code runs in it.

## Proof kind and setup

- Kind: web and api (both surfaces of this pack).

### Three decisions

**Target: Next.js (App Router), pages generated at build time, served by `next start`.** A WordPress site of posts, pages and archives
changes only when someone publishes, which is the case static generation is made for, and Next.js was the owner's first choice for this
pack. The server of `next start` answers what a folder of files cannot, and what this site needs: 301 redirects for the old addresses
(`/?p=1148`, an address without its slash, `/sitemap.xml`), the search page `/?s=`, feeds with their content type, and the 404 status.
`output: "export"` is not used for that reason. Laravel (Blade templates) is the second pack if this one works, for a PHP team that leaves
WordPress but stays on PHP. Other static site tools (Astro, Eleventy) were not tried: the redirects and the search page would then need a
host configuration or a separate function, which this project cannot prove today.

**Content: exported into the new application's own storage; WordPress is switched off.** Two ways exist:

| | Export (this pack) | WordPress as a headless CMS (a separate, later pack) |
|---|---|---|
| What runs after the move | the Next.js application alone | the Next.js application and WordPress (PHP, MySQL) behind it |
| Where content lives | files of the application: one JSON export and the uploads folder | WordPress's database, read through its REST or GraphQL API |
| Editors | edit files or a new CMS; WordPress's admin is gone | keep WordPress's admin |
| Security and hosting | no PHP, no database, no plugins to patch | WordPress must still be patched and hosted |
| Old addresses | the application answers them from the export | the application answers them, WordPress keeps its own |

This pack takes the export: the owner asked to move off WordPress, and an export removes the dependency instead of hiding it. A headless
pack would reuse the templates and differ in the data layer; it is a later pack.

**Theme: Twenty Twenty-One 2.9, a classic theme.** A classic theme (PHP templates, `style.css`, menus, widgets) is what an older site
runs, and the port has to rebuild templates written in PHP, the harder half of the job. Active installations on wordpress.org on
17 December 2026: Twenty Seventeen 300,000, Twenty Twenty 200,000, Twenty Twenty-One 200,000 (all classic); Twenty Twenty-Five, a block
theme, more than 1,000,000. Twenty Twenty-One was chosen over Twenty Seventeen because it is the newest classic default theme and its pages
load two small theme scripts and no jQuery (read on this site's home page), so the port rebuilds templates, not a script library. A block
theme (templates made of blocks, styles from `theme.json`) is the second proof of this pack.

### Setup

**Setup, the same on every build** (in `site.sh build`): fresh install with the site title "Theme Unit Test", the tagline "A WordPress
site moved to Next.js", timezone UTC, date format `F j, Y`, 10 posts per page, permalinks `/%year%/%monthnum%/%day%/%postname%/`; the
default content removed; the test data imported with its authors and media; the primary menu set to "All Pages" and the footer menu to
"Social menu". Five changes made on purpose:

1. **Comments are closed on every post** (existing comments stay visible). The move makes comments read-only; closing them on the
   original makes both sides show the same thing ("Comments are closed.") instead of a form only one side can accept.
2. **Avatars are off** (`show_avatars` 0). With them on, every comment loads a picture from gravatar.com during the capture, a third-party
   address neither side controls.
3. **Dates the import stamps with the clock are frozen**: modification dates follow publication dates, menu items get a fixed date. Without
   this, two builds of the original differ and the feeds' `lastBuildDate` changes with every run.
4. **One gallery no longer shuffles.** "Post Format: Gallery (Tiled)" uses `[gallery ... orderby="rand"]`, so WordPress lists its six
   pictures in a new order on every request. Asked against itself (run 49992696788), the original differed on 8 of 1,272 addresses, all
   this post: its page and the 7 feeds that carry it (the noise floor marked all 8). No port can match a shuffle and the rules allow no
   waiver, so `orderby="rand"` is removed from that post; the pictures keep the order the shortcode lists. The build fails if any shuffled
   gallery is left.
5. **No two terms of one taxonomy share a name.** The test data has two categories called "Foo A" (`foo-a`, and `foo-a-foo-parent`
   under "Foo Parent"), and the import makes two tags called "content περιεχόμενο" (`content`, `content-2`). WordPress lists a post's
   terms by name, so such terms swap places between requests: asked against itself (run 49999225126), the original differed on "Edge
   Case: Many Categories" and on the July 2009 archive that shows it, and the noise floor marked both. Every term whose name an older term
   of its taxonomy already has gets its slug added in brackets ("Foo A (foo-a-foo-parent)", "content περιεχόμενο (content-2)"). The build
   fails if two terms of one taxonomy still share a name.

The footer widget area is empty (`wp widget list sidebar-1` lists nothing after the theme switch). The one scheduled post (2030-01-01) is
not published, so this proof is valid until that date. WordPress is not allowed to make outside requests when it serves pages
(`WP_HTTP_BLOCK_EXTERNAL`), so embeds of YouTube, Twitter and others render as links on both sides.

**Two builds with the final scripts** (`b4`, `b5`, on GitHub-hosted runners, in separate jobs of one run of the web-proof workflow) gave the same 173 files in `uploads/` (the pinned SHA-256 `d25f3814...`), the same database content (SHA-256 `deb092a6...` of the dump without WordPress's own option timestamps and password hashes), and the same address list, byte for byte (`urls.json`, SHA-256 `6a622bd5...`). Run [50010710780](https://github.com/farisbasha/rewrite-anything/actions/runs/50010710780), with the five setup changes above, on the branch `wordpress/selfcheck`, which is never merged (it runs the original on both sides of the hosted web-proof workflow). Earlier runs of the same branch found the shuffled gallery and the shared names (49992696788, 49999225126, 50006465789, 50009523754); before those fixes the uploads and the address list were already the same.

## What will be compared

### The addresses (API proof)

[urls.json](urls.json): **1,272 addresses**, each with the status, `Location` and `Content-Type` the original answered (build `b4`, hosted runner).
Made by [crawl.mjs](crawl.mjs) from the running original: every same-site link in `<a>` and `<link>`, every `src`, `srcset` and `poster`
of `<img>`, `<source>`, `<video>` and `<audio>`, from the home page onwards; every address in the sitemaps; every redirect target; then the
old-address variants of [variants.php](variants.php), which nothing links to but bookmarks and other sites do use.

| Kind | Count | Statuses |
|---|---|---|
| posts (permalink, without the slash, by slug alone, under a wrong date) | 169 | 56 × 200, 56 × 301, 57 × 404 |
| addresses under a post (attachment addresses: 301 to the file, attachment pages are off; the second page of a split post) | 28 | 5 × 200, 23 × 301 |
| pages and other root addresses (`/About/`, `/level-3/`, `/index.php`, `/robots.txt`, ...) | 104 | 24 × 200, 79 × 301, 1 × 404 |
| blog index and its pages (`/page/1/` answers 200, `/page/7/` 404) | 9 | 7 × 200, 2 × 404 |
| category, tag, post format and author archives with their pages | 210 | 208 × 200, 2 × 404 |
| date archives | 38 | 35 × 200, 2 × 301, 1 × 404 |
| feeds: RSS 2 of the site, comments, every category, tag, author and post; Atom and RDF variants | 216 | 216 × 200 |
| sitemaps (`/wp-sitemap.xml` and its six parts; `/sitemap.xml` 301) | 12 | 7 × 200, 1 × 301, 4 × 404 |
| search (`/search/lorem/` and a page past its end) | 2 | 1 × 200, 1 × 404 |
| query-string variants (`?p=`, `?page_id=`, `?cat=`, `?tag=`, `?author=`, `?m=`, `?attachment_id=`, `?feed=`, `?paged=`, `?s=`) | 323 | 18 × 200, 303 × 301, 2 × 404 |
| media files in `uploads/` that a page loads (`src`, `srcset`, `poster`) | 161 | 161 × 200 |
| **total** | **1,272** | 738 × 200, 464 × 301, 70 × 404 |

Content types: 884 `text/html`, 211 `application/rss+xml`, 7 `application/atom+xml`, 1 `application/rdf+xml`, 7 `application/xml`, 1
`text/plain`, 158 `image/jpeg`, 1 `image/gif`, 1 `audio/mpeg`, 1 `video/quicktime`.

**How each address is compared.** [addresses.api.json](addresses.api.json), written from `urls.json` by [api-config.mjs](api-config.mjs):
one plain `GET` per address, redirects not followed, the original as the reference and a second run of the original as the noise floor.

1. the status;
2. the headers `Content-Type` and `Location` (the full target address);
3. the body: an XML body (feeds, sitemaps) whole, minus its `<generator>` element, which names the software that wrote the feed and will
   differ by design; an **HTML body reduced to its facts** by [page-facts.mjs](page-facts.mjs): the title, the `robots` and `description`
   meta, every head link that is canonical, shortlink, prev, next or alternate (not the JSON and oEmbed alternates, which point at
   WordPress's REST API), the page's text in reading order, every link with its text and target, every image with its address and alt
   text, every form with its fields, every `<time>`. Scripts, styles, class names and whitespace between blocks are not compared there: the
   web proof compares what they change on screen. A plain text body whole. A media body (image, audio, video)
   as the SHA-256 and the length of the text the runner decodes it to; a change only inside bytes that are not valid UTF-8 can be
   missed there. Its test
   (`test/packs/wordpress-page-facts.test.ts`, the pull request after this one, written and run with it: 13 of 13 pass) holds a "must still differ" case for each planted defect the facts must see.
4. The built-in normalisers of `rwa prove api` (timestamps, ids, tokens, UUIDs, captured values) are **switched off**: nothing in this
   site is random, and a date in a feed is exactly what the proof must see. Probes and the access matrix are off: every address is a
   public `GET`.

The original against itself with this config (`rwa prove api`, the second side through a proxy that keeps the original's `Host`, because the two base URLs must differ), run 50010710780: **1,272 of 1,272 pass, 0 findings**, verdict pass. Before setup changes 4 and 5 the same check gave 1,264 and then 1,270 of 1,272, every difference marked as noise.

The two sides answer at the same address: the port is built with the original's address (`http://127.0.0.1:18110`) as its site address,
as a real move keeps the domain. In the API proof both run at once, so the port listens on 18111; in the web proof each side is captured
alone and the port listens on 18110 too (web-proof.json `portServer` and `originalServer` on the same port, allowed since #339). No address
is rewritten in a comparison. The API proof folder is `examples/api-wordpress-to-nextjs/` (the hosted workflow reads `examples/*/proof.json`),
added with the port; it uses this `addresses.api.json` and `page-facts.mjs` unchanged.

### The pages (web proof)

[flow.json](flow.json): **27 states at two viewports** (phone 384 × 762, desktop 1280 × 900), 54 results. A state is a fresh page load;
an address ending in `#comments` or `#colophon` opens the page scrolled to that part.

| State | Address | What it shows |
|---|---|---|
| home | `/` | blog index, page 1: the sticky post first; Twenty Twenty-One shows each post in full on the index |
| home-page-2 | `/page/2/` | blog index, page 2 (pagination with both directions) |
| home-last-page | `/page/6/` | last page of the index |
| post-markup | `/2013/01/11/markup-html-tags-and-formatting/` | a post: headings, lists, tables, code, quotes |
| post-featured-image | `/2012/03/15/template-featured-image-horizontal/` | a post with a featured image |
| post-image-alignment | `/2013/01/10/markup-image-alignment/` | images with alignment, captions and alt text |
| post-gallery | `/2010/09/10/post-format-gallery/` | [gallery] shortcode |
| post-blocks-cover | `/2018/11/03/block-cover/` | block content (cover, columns), block-supports styles |
| post-spacing-presets | `/2023/01/16/wp-6-1-spacing-presets/` | block layout containers with generated class names |
| post-comments | `/2012/01/03/template-comments/#comments` | threaded comments, read-only (comments are closed) |
| post-meta-footer | `/2009/07/02/edge-case-many-categories/#colophon` | post footer: date, author, many categories, tags; site footer |
| post-paginated-2 | `/2012/01/08/template-paginated/2/` | second page of a post split with <!--nextpage--> |
| post-password | `/2012/01/04/template-password-protected/` | password form instead of the content |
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
| menu-open | `/` | one click on the first visible of: the menu button (phone, opens the primary menu) or the first submenu toggle (desktop, the menu button is hidden there) |

The original against its second capture, through `scripts/web-proof/capture.sh` with `originalServer` (build `b4`): **54 of 54 pass both comparators at 0 px**, and the second build reports no console error the first does not (errors both share are not listed by this check). This was not only a second capture of one build: in the same run the "port" side was the independent second build `b5`, captured in its own job with `portServer` on the same port, and judged against `b4` by the hosted judge. Run 50010710780, judge job report `{"total":54,"pass":54,"verdict":"pass"}` (the same in 49983564125 before setup changes 4 and 5).

## Planted defects

Each is put into a copy of the finished port, one at a time; each must be caught by the check named, before the result counts.

| # | Defect | Must be caught by |
|---|---|---|
| 1 | broken permalink: posts linked as `/<slug>/` instead of the dated address | API (facts: link targets everywhere) |
| 2 | missing redirect: `/?p=<id>` answers 404 instead of 301 to the post | API (status) |
| 3 | wrong pagination: 9 posts per page instead of 10 | API (facts of `/page/2/` onwards, `/page/6/`) and web (home-page-2, home-last-page) |
| 4 | missing category: a post's second category is dropped | API (facts of the post, the category archive, the category feed) and web (post-meta-footer) |
| 5 | changed menu: two items of the primary menu swapped | API (facts: link order on every page) and web (menu-open, phone) |
| 6 | missing feed item: the oldest item of `/feed/` dropped | API (feed body) |
| 7 | wrong date format: `Y-m-d` instead of `F j, Y` on posts | API (facts: text) and web (pixels, structure) |
| 8 | lost image alt text: `alt` emptied on images in content | API (facts: image alt) and web (structure: an image's name is its alt) |
| 9 | canonical link pointing at the address without the slash | API (facts: head link) |
| 10 | a feed served as `text/xml` instead of `application/rss+xml` | API (content type) |

## Pass criteria

The application passes only if **both** proofs pass on `main` in the hosted workflows, with no waiver, no ignore rule and no hand-typed
tolerance:

- **API:** every address in `urls.json` gives no finding at any severity (`failOn: any`); the noise floor is the original against itself.
- **Web:** every one of the 54 results passes structure (default same-browser tolerances) and pixels (budget = the noise floor of the
  original, 0 px if clean), and the port reports no console error the original does not.
- **The ten planted defects** are each caught by the check named above.

Verified needs both the web and the API proof: the pack declares both surfaces (#334), and the ledger requires a passing entry of each.

Rules for the port: it is written from this pack's files and the site only (the running original, its export, the theme's files as
documentation). The numbers of the **first complete run** are kept as they are, before any fix. Every place where the pack was wrong or
silent is logged in the pack's porting log; a fix after the first run is allowed and is logged with what it fixed. No change to a
comparator, a tolerance, the flow, `urls.json`, `addresses.api.json`, `page-facts.mjs` or this list of states after the port starts; if
one turns out to be necessary it is reported here as a deviation with its reason.

## Not compared

Addresses left out of the list, with the reason:

- WordPress's own application, which is gone after the move and has no content: `/wp-admin/`, `/wp-login.php`, `/wp-json/` and
  `?rest_route=`, `/xmlrpc.php`, `/wp-cron.php`, `/wp-comments-post.php`, `?replytocom=` (comments are closed), the theme's and core's
  script and style files (`/wp-content/themes/`, `/wp-includes/`).
- `/favicon.ico`: WordPress answers 302 to its own logo in `/wp-includes/` because the site has no icon. The new application serves its own.
- Same-site links with a query string found in pages are not followed. [urls.dropped.json](urls.dropped.json) counts them by parameter
  names: `ver` 707 (theme and core files with a version string: not content), `rsd` 350 (XML-RPC discovery, gone), `p` 84 (shortlinks, already in the list through the `?p=` variants), `url` and `format&url` 84 each (oEmbed, gone with the REST API), the Query Loop page numbers `query-0-page` to `query-5-page` 16, `w` 3, `s` 2, and one each of `_`, `feed` and `redirect_to`.
- Media files no page shows (sizes WordPress made but no page uses): 173 files are in `uploads/`, 161 of them are in the list.

Not measured: anything after the first paint (scrolling, hover, focus, the dark-mode switch, animations), the submit of the password form
(the form itself is compared), the page numbers of a Query Loop block inside a post (`?query-0-page=2`, in the dropped links above),
embeds of third-party sites (both sides show the link), editing content, other browsers, performance, and how search ranks results beyond
the order WordPress shows.

## Amendments

- 17 December 2026, after the port started. **A fact was wrong; no criterion changes.** "The footer widget area is empty" (Setup):
  it is not. `wp widget list sidebar-1` does not list block widgets, and the site has WordPress's five default block widgets on every
  page (Search, Recent Posts, Recent Comments, Archives, Categories), seen in the mirror of the original's answers. They are part of
  every page the proofs compare, as before; the port builds them from the content (PORT-LOG entry 4).
- 17 December 2026. **A note of the flow was wrong; the states are unchanged.** The note of `home` in `flow.json` says Twenty
  Twenty-One shows each post in full on the index; it shows excerpts (`display_excerpt_or_full_post` defaults to `excerpt`). Notes
  are not criteria; the state is captured as it is (PORT-LOG entry 3).
- 17 December 2026. **The numbers of the first complete runs, kept as they are; no criterion changes.** Web, the first hosted run
  of the whole port (branch preview, run 50054963761): 43 of 54 results passed; 11 failed (sub-pixel text shifts on six desktop and
  three phone states, the submenu of `menu-open` did not open, `page-about` lacked `aria-current`). After the fixes in PORT-LOG entries
  17 and 18, 54 of 54 (branch run 50065988011). API, the first hosted run of the port (branch run 50065994264, after the feed fixes of
  entries 13 to 16 found on the local mirror): 1,272 of 1,272. The proofs that count are the runs on `main`.
- 17 December 2026. **A planted defect was missed by a check named for it; the judge, not the criterion, changed.** lost-alt-text
  passed the web proof (run 50080034951): the structure check did not compare image names (#306). The structure check was made
  stricter for every web pack in #459 (no committed verdict flips) and a new run caught it (50096916182). Both runs are in DEFECTS.md.
