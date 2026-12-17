---
when: phase=port|fix, mode=app
level: must
check: rwa prove api
evidence: examples/theme-unit-test/port/lib/feeds.ts
---
# WordPress to Next.js: feeds and sitemaps

A feed reader and a search engine read the old addresses too; the API proof compares feeds and sitemaps byte for byte (only the
`<generator>` element is left out). Measured on 216 feeds and 12 sitemap addresses of the Theme Unit Test site.

| id | WordPress | Next.js | Why |
|---|---|---|---|
| feeds.01 | `wp-includes/feed-rss2.php`, `feed-rss2-comments.php`, `feed-atom.php`, `feed-atom-comments.php`, `feed-rdf.php`, `feed-rss.php` | string functions that write the same bytes | PHP drops the one newline after `?>`; work the tabs out line by line and check them against the original's feed |
| feeds.02 | `lastBuildDate`: the newest modification among the feed's posts; no posts, the newest modification on the site; a comments feed, the newest of its comments and posts | the same three cases | an empty category feed still has a date |
| feeds.03 | RSS 0.92 and RDF name WordPress outside a `<generator>` element (`<!-- generator="WordPress/7.2" -->`, `admin:generatorAgent`) | write the same text | a comparison that leaves out only `<generator>` sees them |
| feeds.04 | one feed is one request: image loading and counters continue from item to item. `wp_unique_id()` is one counter for all prefixes (`modal-`, `wp-block-gallery-`, `wp-block-search__input-`, `is-style-…--`, `wp-duotone-…-` and more); Categories blocks and shortcodes count apart, a Categories list without writing its number | renumber each family per feed from the per-post export (export.03); decide image loading once per distinct tag in feed order | a post's text differs between feeds that show it at other positions |
| feeds.08 | blocks write the request: Post Navigation Link nothing (not singular), Query Title and Term Description the archive's, Page List marks the page whose id is the queried object's, a Categories list the queried category, Search shows the words, Query Loop and Log in links use the feed's address | fill these per feed (export.09 markers for Query Title and Term Description) | the export renders a post as a single view |
| feeds.09 | after the first post with blocks in a request, `wpautop()` runs after `shortcode_unautop()`, so later classic posts keep the `<p>` around a lone shortcode | use the export's text rendered after a block post (export.10) for every classic post after the first post with blocks | `do_blocks()` removes `wpautop()` and puts it back at the same priority, now last |
| feeds.10 | a search feed is ordered by date, not by relevance | sort it by date | the search page orders by relevance |
| feeds.05 | threaded replies in a feed start with "In reply to <parent>." | prepend it (escaped in the description, a paragraph in the content) | `get_comment_text()` adds it for feeds only |
| feeds.06 | core sitemaps: posts and pages by ID with `lastmod` (`post_modified_gmt`), the home page first in the pages sitemap with the newest modification, terms by ID without empty ones, authors with posts | the same; an unknown sitemap name answers the theme's 404 page | |
| feeds.07 | the post comments feed of a page links to the site (`is_single()` is false for a page) | the same | |
