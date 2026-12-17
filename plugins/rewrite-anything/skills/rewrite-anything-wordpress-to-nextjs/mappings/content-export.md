---
when: phase=plan|scaffold|port|fix, mode=app
level: must
check: rwa prove api
evidence: snippets/wp-export.php
---
# WordPress to Next.js: exporting the content

The new application reads the site from files written once, while WordPress still runs: `snippets/wp-export.php` (WP-CLI) for
the data, `snippets/wp-content-from-pages.mjs` for the content as WordPress serves it. Measured on the Theme Unit Test site: every
rule below was a difference the API proof found until the export did it.

| id | WordPress | Next.js | Why |
|---|---|---|---|
| export.01 | a post's content as a visitor sees it on the post's page | read it from the served page (the theme's content element), not from `the_content()` in WP-CLI | inside one CLI process image loading attributes, block instance numbers, the request URI, the date globals and shortcode paragraphs differ from a real request |
| export.02 | the excerpt a listing shows (`the_excerpt()`) | render it with an empty main query and `$more = 0` set after `setup_postdata()` | with a single-view query in place the excerpt runs past `<!--more-->` |
| export.03 | the text of a post in a feed (`the_excerpt_rss()`, then `get_the_content_feed()`) | render it in a fresh process per post, description first | counters run per request; a fresh process per post gives numbers that start at 1, which the application renumbers per feed (feeds.04) |
| export.04 | the document title of a single view (`wp_get_document_title()`) | export it | WordPress texturizes the joined title once more (`'` becomes `’`), which the application cannot redo from the stored title |
| export.05 | a menu item's own `post_parent` | export it with the menu | WordPress marks a parent item `current-page-parent` from it |
| export.06 | the styles a page prints: `wp_get_global_stylesheet()`, each block's global rules (`get_styles_for_block()`), the inline styles of enqueued handles | export them; read the block CSS files from the pinned WordPress | the inline `<style>` blocks are WordPress's files byte for byte, the global ones are computed |
| export.07 | the clock: the import stamps modification dates; the site's widgets and theme switch write timestamps | freeze modification dates to publication dates before exporting | feeds print `lastBuildDate` from them, and two builds differ otherwise |
| export.08 | content in the export | keep absolute URLs of the site as `{{origin}}` | the application may answer at another address during the move |
| export.09 | blocks whose output depends on the request (Query Title, Term Description) | in the feed export, replace their output by a marker with their attributes (`render_block_{name}` filter) | rendered as a single view they write nothing, and the application cannot tell where they were |
| export.10 | a classic post's feed text after a post with blocks went through `the_content` | render it again in a process that first runs one block through `the_content`; keep it where it differs | the filter order changes for the rest of the request (feeds.09) |
