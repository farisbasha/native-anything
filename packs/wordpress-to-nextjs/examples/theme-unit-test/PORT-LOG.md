# Port log: wordpress-to-nextjs (Theme Unit Test site)

Written while porting, entry by entry, as it happened. Times are UTC+5:30, 17 to 18 December 2026.

## What I read

- This pack's files: SKILL.md, mappings/addresses.md, the checklists, PREREG.md of this folder.
- The packs `react-vite-to-nextjs` (a Next.js port served by `next start`) and `laravel-to-express` (an API proof folder).
- The running original only through what it answers: the mirror of all 1,272 addresses (`mirror.mjs`) and the content export
  (`snippets/wp-export.php`). The theme's files (Twenty Twenty-One 2.9) as documentation of its markup.

## Log

- 1. Before the port, the pack was silent on randomness in the original: a `[gallery orderby="rand"]` and two terms with one name
  made the original differ from itself (PREREG.md, setup changes 4 and 5). Fixed in the setup, not in the port.
- 2. Before the port, the pack was silent on where WordPress can run while porting: the shared Linux box was overloaded by two
  rebuilds of the original. The export and a mirror of every answer now come from the hosted runner (`mirror.mjs`), so the port is
  written against files, without WordPress on the developer's machine.

- 3. The pack said nothing about the theme's listing template: Twenty Twenty-One shows excerpts on the index and archives
  (`display_excerpt_or_full_post` defaults to `excerpt`), and each post format has its own excerpt part (an aside shows the full
  content, a gallery its first gallery block). The flow note for `home` in PREREG.md guessed "in full"; notes are not criteria, the
  states are unchanged. The export now carries the first blocks each format part may print (`snippets/wp-export.php`, `blocks`).
- 4. The pre-registration said the footer widget area was empty; it is not: `wp widget list sidebar-1` does not list block widgets,
  and the site has WordPress's five default block widgets on every page (search, latest posts, latest comments, archives,
  categories). Recorded under Amendments of PREREG.md; the port builds the five from the content.
- 5. Next.js 16 serves a rewrite from `proxy.ts` in-process only when its origin is the server's own (`req.url`'s, "localhost" when
  started with `-H 127.0.0.1`); a URL built from the Host header was proxied over the network and looped. Seen as "Failed to proxy".
- 6. `notFound()` beside a dynamic root layout renders Next's error shell, not the layout's `not-found.tsx`; the theme's 404 page is
  rendered by a page and answered with status 404 by the route handler. Measured: 66 addresses answered an empty title before.
- 7. Next stores a generated page under its decoded name (`/greek/επίπεδο-2/`) and does not find it from the percent-encoded address
  WordPress uses; such addresses are rendered by the server. WordPress writes slugs in lower-case percent-encoding in `Location`.
- 8. A redirect answered from `proxy.ts` gets the target URL as its body; WordPress's 301 has an empty body. Redirects are answered by
  a route handler.
- 9. The sticky post: WordPress puts it in front of page 1 only (11 posts there) and keeps it in its date position later (page 4).
- 10. Search: WordPress's rules are specific (terms split on spaces, commas and plus signs, stopwords dropped, password-protected
  posts left out for visitors, title matches first, then by date; an empty search lists posts and pages, 77). Ported from
  `WP_Query::parse_search` and `parse_search_order`; the export carries the stored title, excerpt and content.
- 11. The export rendered some content in the wrong request context, found by comparing with the original: the excerpt ran past
  `<!--more-->` (the main query was a single view), the Calendar block showed the export's month (it reads `$year` and `$monthnum`),
  the Query Loop and Log in blocks built links without the request URI and host, and a Navigation block in a feed was labelled
  "Navigation 3" (blocks count instances per request; feeds now render in a fresh process).
- 12. Feeds are compared byte for byte: the port writes WordPress's feed templates, whitespace included (PHP drops the newline after
  `?>`). RSS 0.92 and RDF name WordPress (`<!-- generator="WordPress/7.2" -->`, `admin:generatorAgent`) outside a `<generator>`
  element, so the port writes the same text.
- 13. A feed is one request, so what WordPress counts per request is counted again over the feed's items: `wp_unique_id()` is one
  counter for every prefix (Navigation modals, Archives and Search block ids, Gallery classes, block style variation instances,
  custom duotone filters), the Categories block has its own counter that a list also advances without writing it, and image loading
  (`fetchpriority`, `loading="lazy"`, `sizes="auto, …"`) is decided once per distinct tag (`wp_filter_content_tags()` replaces every
  copy). Measured on the home feed: the Button post's `is-style-outline--10` follows a gallery (8) and a duotone filter (9).
- 14. Some blocks write the request itself, and the export rendered a post as a single view: the Post Navigation Link writes nothing
  in a feed (not singular), the Query Title and Term Description write the archive's title and description, the Page List marks the
  page whose id equals the queried object's (a category with id 2 marks the page with id 2), the Categories list marks the queried
  category, the Search block shows the search words and Log in returns to the feed's address. The export now leaves markers for the
  Query Title and Term Description; the port fills all of these per feed.
- 15. Once a post with blocks went through `the_content`, `do_blocks()` puts `wpautop()` back after `shortcode_unautop()`, so in
  every later classic post of the same request a shortcode alone in a paragraph keeps its `<p>` (a `[gallery]`, a `[caption]`).
  Measured on `/tag/gallery/feed/` and `/tag/image/feed/`. The export renders each classic post a second time after one block
  (`contentAfterBlocks`, kept where it differs) and the port picks that text after the first post with blocks.
- 16. A search feed is ordered by date; the search page by relevance. `/search/lorem/feed/rss2/` lists the page "Lorem Ipsum" last.
- 17. React writes `Published<!-- --> ` for `Published{' '}`: two text nodes. Chrome shapes each node apart, which moved letters by a
  fraction of a pixel in six states of the first hosted web proof (12 to 49 pixels each). Text and values are joined into one string.
- 18. Twenty Twenty-One's submenu toggles call `twentytwentyoneExpandSubMenu(this)` from an `onclick` attribute, which React does not
  write; the menu-open state did not open. A small script binds the same function. The current menu link carries `aria-current`.

## Turned into rules

- Entry 3: `templates.03` (excerpt parts per post format); the export of first blocks: `export.01`.
- Entry 5: `server.02`. Entry 6: `server.04`. Entry 7: `server.05`, `addresses.11`. Entry 8: `addresses.12`.
- Entry 9: `addresses.15`. Entry 10: the search rules sit in the port (`lib/route.ts`), named in `addresses.14` for the feed form.
- Entry 11: `export.01`, `export.02`, `export.03`. Entry 12: `feeds.01`, `feeds.03`.
- Entry 13: `feeds.04`. Entry 14: `feeds.08`, `export.09`. Entry 15: `feeds.09`, `export.10`. Entry 16: `feeds.10`.
- Entry 17: `templates.09`. Entry 18: `templates.10`, `templates.04` (the `aria-current` part).

## Not turned into rules

- Entries 1 and 2: they are about this proof's setup (randomness in the original, where the original runs), recorded in PREREG.md
  and in the folder's scripts; a site owner moving a real site has neither problem in this form.
- Entry 4: a fact of this site (the default block widgets); the general point, read the widgets from the content and not from
  `wp widget list`, is in the snippets README.
- Entry 10's search algorithm is code, not a rule: the rule would only repeat `WP_Query::parse_search`; the port's `searchPosts` is
  the reference.
