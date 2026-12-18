# Pre-registration: gatsby-to-nextjs

Written 18 December 2026, **before any line of the port exists**. The original was built twice from its pin, served, crawled and
captured, and each of its two builds was judged against the other (the A/A runs below), to choose the states and addresses and to
check that each can be reached. No Next.js code was written or run against it. This file is the contract: the port is written after
it is merged.

## Application

- Repository: https://github.com/alxshelepenok/lumen
- Commit: `e112818e95f28d74846565df380381b8ea534baf` (release 2.0.62, committed 15 February 2026: the last commit on Gatsby; the next
  one, `0a33000` "replace gatsby with astro", moved the project to Astro in September 2026)
- Licence: MIT, `LICENSE` at that commit ("Copyright (c) 2016-2026 Alex Shelepenok")
- What it is and who uses it: a blog starter, about 2,000 stars, maintained since 2016, used as the base of many personal blogs. At
  the pin: Gatsby 5.14.6, React 18.3, markdown through `gatsby-transformer-remark` 6.14 (remark-images, prism, autolink headers,
  smartypants, external links, responsive iframes), `gatsby-plugin-image` 3.14 with `gatsby-plugin-sharp` 5.14 (sharp 0.32.6),
  `gatsby-plugin-feed` 5.14, `gatsby-plugin-sitemap` 6.14, `gatsby-plugin-manifest` 5.14, Google gtag, Sentry (no DSN at build),
  SCSS modules, a light/dark switch kept in localStorage. Pages come from GraphQL page queries and static queries
  (`useStaticQuery`, `StaticQuery`), `gatsby-node` (`createPages`, `onCreateNode`, `onCreateWebpackConfig`), `gatsby-ssr`
  (`onRenderBody`: the inline theme script, `lang`) and `gatsby-browser`/`gatsby-ssr` `wrapRootElement` (the state provider).
- Size: 5 posts, 2 pages, 12 tags, 4 categories; 26 pages built (index in two pages of 4, a page per post, page, tag and category,
  the tag and category lists), the 404 page, the RSS feed, a sitemap index and one sitemap, a web manifest with 9 icons, and 32
  resized images (the avatar in AVIF, WebP and PNG; the post images in JPEG and WebP at six widths). Thin content (lorem ipsum), so
  the proof is about the machinery, not the writing.
- Candidates looked at and why not used:
  - `gatsbyjs/gatsby-starter-blog` (0BSD, 3,500 stars, the catalogue's first sample): no tags, no pagination, no sitemap.
  - `LekoArts/gatsby-starter-minimal-blog` (0BSD, archived): its pages live in the npm theme `@lekoarts/gatsby-theme-minimal-blog`,
    so the code to port is not in the repository.
  - `Vagr9K/gatsby-advanced-starter` (MIT, 1,550 stars): no push since December 2023.
  - `taniarascia/taniarascia.com` (MIT code, 2,100 stars): a real site, but its articles are the author's own writing and the
    repository does not say they are under the MIT licence.
  - `greglobinski/gatsby-starter-hero-blog` (MIT): archived, last push January 2023.
  None was built, captured or ported.

## Proof kind and setup

- Kind: **both web and API** (`surfaces: [web, api]`, as `wordpress-to-nextjs`). `verified` needs both proofs.
- The original: `examples/lumen/build-original.sh` clones the pin, installs with bun 1.3.9 (the newest bun on the pin's date; the
  original's own workflow used `latest`) from the committed `bun.lockb` (`--frozen-lockfile`), and runs `gatsby build` on Node 22.
  **Nothing in the original is changed**: the gtag id, the site URL (`https://lumen.alxshelepenok.com`, written into the feed, the
  sitemap and the social metas) and the content stay as they are. bun runs install scripts only for its built-in trusted list
  (sharp needs its binary).
- The port gets the original's `content/` folder (markdown, images, `config.json`) from the same pin at build time, as a real move
  keeps the content files; no built output of the original is read by the port or its build.
- Web: phone 384 x 762 (Galaxy A22 5G profile, 2.8125x, touch) and desktop 1280 x 900, light mode, the Chrome of the hosted runner,
  the page clock frozen at the default date. Both sides are static folders served by the capture's own static host (file,
  `<path>.html`, `<path>/index.html`, then the build's `404.html` with status 404). Every state starts from a fresh browser.
- API: both sides served by one static host (`examples/api-gatsby-to-nextjs/rig/serve.mjs`, the same lookup as the capture's), the
  original at 127.0.0.1:18121, the port at 18122, every request a GET.

## What will be compared

### Web proof (pages): 16 states, 2 viewports, 32 results

[flow.json](../examples/lumen/flow.json).

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| home | index page 1: four posts, sidebar, PREV disabled | `/` | page query with limit/skip, `gatsby-plugin-image` avatar, sidebar static query |
| home-page-2 | index page 2: one post, NEXT disabled | `/page/1` | the pagination paths `createPages` writes |
| home-next | index page 2 | `/`, tap "→ NEXT" | client-side navigation (Gatsby `Link`) |
| post | a post: body, processed image, figure, date, three tags, author line | `/posts/a-brief-history-of-typography` | markdown pipeline, remark images, tags |
| post-no-tags | a post without tags | `/posts/the-origins-of-social-stationery-lettering` | the optional tag list |
| post-by-link | a post | `/`, tap a post title | client-side navigation to a post |
| page-about | a page with a relative image | `/pages/about` | page template, remark image of a page |
| page-contacts | a page whose image is written `/image.jpg` | `/pages/contacts` | how an absolute image path in markdown resolves |
| tags | tag list with counts | `/tags` | `group` static query, kebab-case paths |
| tag | one tag's posts | `/tag/innovation` | per-tag pages of `createPages` |
| tag-by-link | a tag page | `/tags`, tap "Linotype (1)" | client-side navigation |
| categories | category list with counts | `/categories` | |
| category | two posts of a category | `/category/design-inspiration` | |
| not-found | the 404 page, status 404 | `/no-such-page` | the build's own 404 |
| theme-dark | the dark theme | `/`, click the theme switch | the switch drawn only after hydration, the class on `<html>` |
| theme-dark-kept | a post in the dark theme | `/`, click the switch, then load a post | localStorage read by the inline script of `onRenderBody` |

### API proof (addresses): 103 requests

`examples/lumen/urls.json`, listed by [crawl.mjs](../examples/lumen/crawl.mjs) from the served original (links, head links, images,
the feed, the sitemaps and the manifest, followed from `/`), then every page address once more without its trailing slash, and two
unknown addresses. [lumen.api.json](../examples/lumen/lumen.api.json), written by `api-config.mjs`, replayed by `rwa prove api` on
OLD, NEW and OLD again.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| pages (27) | the 26 pages and `/` | GET, trailing slash | every old address keeps answering |
| pages without slash (26) | the same without the slash | GET | old links written without it |
| unknown (2) | `/no-such-page/`, `/posts/no-such-post` | GET | 404 status and page |
| feed and sitemaps (3) | `/rss.xml`, `/sitemap-index.xml`, `/sitemap-0.xml` | GET | what feed readers and search engines read |
| manifest and icons (10) | `/manifest.webmanifest`, the favicon and 8 icons, each with its `?v=` hash | GET | install icons, the head links |
| images (35) | every resized image the pages, the feed and the metas name: avatar (AVIF, WebP, PNG), post and page images (JPEG, WebP, 6 widths), the originals the social metas name | GET | image addresses are kept; the bytes too |

Compared per request: status, `Content-Type`, and the body through
[page-facts.mjs](../examples/lumen/page-facts.mjs):

- HTML is reduced to its facts: title; meta description, image, every `og:` and `twitter:` meta; head links (alternate, sitemap,
  icon, manifest, apple-touch-icon, canonical, prev, next) with type, sizes, title and address; the text block by block; every link
  with its text, address, `target` and `rel`; every image with `src`, `alt`, `srcset`, `sizes`; every `<source>` with type,
  `srcset`, `data-srcset`, `sizes`. Scripts, styles, class names, `<noscript>` copies and whitespace between blocks are not kept.
- The feed and the sitemaps are compared whole except **three declared differences, each one the original has with itself**:
  `<lastBuildDate>` (the build's clock), `<generator>` (the name of the software) and the order of the sitemap's `<url>` entries
  (sorted before comparing). Evidence: two builds of the pin on the same machine (fb box, Docker `node:22`, 18 Dec) differ in
  exactly these: `rss.xml` in `lastBuildDate` (`23:26:26` and `23:30:01`), `sitemap-0.xml` in the order of the five post addresses.
- The manifest is compared whole; images by the SHA-256 of their bytes.

### A/A runs (the original against itself, before the port)

| Run | Where | Result | What it showed |
|---|---|---|---|
| API, build a vs build b | this Mac, local | **MATCH 103/103**, noise 0/103 | the three declared differences are the only ones between two builds; every image byte-identical |
| web [50186324250](https://github.com/farisbasha/rewrite-anything/actions/runs/50186324250) | hosted, branch `gatsby/aa` (its `build-port.sh` builds the original again; not merged) | **pass, 32 of 32**, noise floor 0 px | the original built twice on runners (bun and `gatsby build` work there), the 16 states on both viewports, structure, pixels and console. Looked at the captures: the client-side navigations land on page 2, the post and the Linotype tag; the switch turns the page dark and the next full load of a post stays dark; the post images are loaded, not their placeholders |

## Pass criteria

- The pack is `verified` only when **both** proofs pass on hosted runners, dispatched from `main`, with **no waiver, no ignore rule,
  no hand-typed tolerance and no change to a comparator or threshold**:
  1. web: every one of the 32 results passes the structure check (default same-browser tolerances), the replica check with the pixel
     budget equal to the original's noise floor, and the console check (`pageChecks.console`: no error or exception the original
     does not have);
  2. API: verdict `pass` at `failOn: any` on all 103 requests; the noise floor (the original against itself in the same run) is 0.
- What this asks of the port, said now: the same page addresses with trailing slashes, the same feed (items, order, links, HTML of
  each item) and sitemap entries, the same image addresses (`/static/<md5 of the file>/<digest of the options>/<name>.<ext>`) with
  the same bytes, the same icons and manifest, the original's quirks kept (the date format, the `/page/1` path of the second page,
  a disabled PREV that links to `/`).
- No declared difference beyond the three above.

### Planted defects (written now; each run one at a time on the finished port)

Web (`examples/lumen/mutants.sh`, judged by structure, pixels and console on both viewports):

| Id | Defect | Expected |
|---|---|---|
| w-per-page | the index shows 5 posts per page instead of `feedLimit` (4) | caught: home, home-page-2 |
| w-date-format | the feed's date as "Sep 2016" instead of "September 2016" | caught: home and lists |
| w-no-tags | a post's tag list not drawn | caught: post |
| w-prev-enabled | PREV drawn as enabled on the first page | caught: home (colour) |
| w-avatar-square | the avatar without its round corners | caught: every page with the sidebar |
| w-theme-not-kept | the switch changes the class but does not write localStorage | caught: theme-dark-kept only |
| w-default-404 | no own 404 page (the framework's default) | caught: not-found |
| w-image-plain | remark images as a plain `<img>` (no wrapper, no blurred placeholder) | caught: post, page-about |
| w-tags-by-count | the tag list sorted by count instead of by name | caught: tags |
| w-hydration | text that differs between the server and the browser, hidden | caught: console |

API (`examples/api-gatsby-to-nextjs/rig/mutants.json`, judged by `rwa prove api`):

| Id | Defect | Expected |
|---|---|---|
| a-feed-order | feed items oldest first | caught: `/rss.xml` |
| a-feed-link-slash | feed item links with a trailing slash | caught: `/rss.xml` |
| a-sitemap-no-tags | `/tags/` missing from the sitemap | caught: `/sitemap-0.xml` |
| a-sitemap-no-slash | sitemap addresses without the trailing slash | caught: `/sitemap-0.xml` |
| a-page-path | the second index page at `/page/2` instead of `/page/1` | caught: `/page/1`, links, sitemap |
| a-tag-path | tag pages at the URL-encoded tag instead of kebab-case | caught: tag pages, links, sitemap |
| a-no-description | a post without its meta description | caught: the post's facts |
| a-no-target | sidebar contact links without `target="_blank"` | caught: the facts of every page with the sidebar |
| a-image-relative | the social image meta without the site address | caught: post and page facts |
| a-srcset-width | one width (1440) missing from the post images | caught: facts, the image address |
| a-manifest | the manifest's `short_name` changed | caught: `/manifest.webmanifest` |
| a-drafts | drafts not filtered out of the feed | **missed expected**: the sample has no draft post, so the feed is the same |

## Not compared

- MDX: the sample's content is markdown through remark; an MDX mapping would have no evidence here. A second application with MDX
  is listed in `proof/README.md` as the next candidate.
- `pageChecks.withoutJavaScript`: the theme switch of every page is drawn only after hydration on the original (`useEffect`), so a
  page without JavaScript never matches the original's loaded page. That the HTML is rendered at build time is checked instead by
  the API proof, which reads the HTML without running it.
- Dark mode from the system setting (`prefers-color-scheme`): the browser is light; dark is covered through the switch only.
- Scrolling, hover and focus, animations (the switch's transition, the image fade-in), lazy images below the fold after scrolling.
- Code highlighting (prism) and responsive iframes: the plugins are configured but no post has a code block or an iframe.
- Tag and category pages beyond one page: every tag has one post and the largest category two.
- Gatsby's own files: `page-data/`, JavaScript chunks, `_gatsby/`, `~partytown/`, `chunk-map.json`, the removed service worker.
  They are how Gatsby works, not addresses of the site; the port has none of them.
- The gtag script's requests to Google and Sentry (no DSN at build): not compared.
- Other browsers, performance, build time, the development server.

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->

### Amendment 1, 18 December 2026: build the original with `UV_THREADPOOL_SIZE=1`

**What changed.** `examples/lumen/build-original.sh` runs `gatsby build` with `UV_THREADPOOL_SIZE=1` (one libuv worker thread for file
reads). Nothing else: states, addresses, criteria, thresholds and defects are unchanged.

**Why.** The original disagrees with itself. Two posts have the same `date`
(`2016-09-01T23:46:37.121Z`), and Gatsby's date sort leaves their order to the order in which `gatsby-source-filesystem` created
the nodes, which follows when its parallel file reads finish. On hosted runners the order on `/` and in `rss.xml` changes from
build to build of the pin. "Setup" above said two builds differ only in `lastBuildDate`, the `generator` and the sitemap's entry
order: that was measured on one machine and is wrong for runners. Measured on the throwaway branch `gatsby/ties` (never merged),
run [50218075958](https://github.com/farisbasha/rewrite-anything/actions/runs/50218075958), clean builds from one install (E = Exploring
the Depths of Innovation first, Q = The Quantum Leap in Digital Architecture first; the sitemap hash is the SHA-256 of its `<loc>`
sequence, first 12 characters):

| Setting | Builds | Order on `/` and in `rss.xml` | Sitemap `<loc>` sequence |
|---|---|---|---|
| default (port job) | 5 | E E E Q Q | 5 different hashes |
| default (judge job) | 2 | Q Q | 2 different hashes |
| `GATSBY_CPU_COUNT=1` | 3 | Q Q E | 3 different hashes |
| `UV_THREADPOOL_SIZE=1` | 5 | E E E E E | one hash, `92797eb5efb5`, all 5 |

With one thread the reads finish in the order they were started (the sorted path order of the files), so every build is the same.
The web run 50212608377 of the port (branch `gatsby/port-main`, 30 of 32) failed exactly here: its judge built the original Q first.
This is a setting of the build machine, not a change to the original's code or content, and it is the only build-to-build variation
left that a visitor can see. The three differences declared above stay declared.

