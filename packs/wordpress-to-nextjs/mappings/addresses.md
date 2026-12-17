---
when: phase=plan|port|fix, mode=app
level: must
check: rwa prove api
evidence: examples/theme-unit-test/urls.json
---
# WordPress to Next.js: old addresses

How the original answers its addresses, measured on WordPress 7.2.0 (`examples/theme-unit-test/urls.json`, 1,272 addresses), and
what the new application must do to answer the same way. Measure your own site the same way before you port: these are defaults
of WordPress, and plugins change them.

## Addresses

| id | WordPress answers | Next.js | Why |
|---|---|---|---|
| addresses.01 | `/?p=<id>`, `/?page_id=<id>`, `/?cat=<id>`, `/?tag=<slug>`, `/?author=<id>`, `/?m=<yyyymm>`, `/?attachment_id=<id>`: 301 to the pretty address (303 of 323 query variants) | a redirect table built from the export, applied before routing | the routes of the App Router never see the query string of `/`; without the table every old link to `?p=` shows the home page with 200 |
| addresses.02 | a redirect is **301** with the full address in `Location` | `statusCode: 301` in `redirects()`, or `NextResponse.redirect(url, 301)` | `permanent: true` answers **308** ([Next.js docs, redirects](https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/05-config/01-next-config-js/redirects.mdx): "if `true` will use the 308 status code"); the old address then answers a different status |
| addresses.03 | an address without the trailing slash: 301 to the address with it | answer it with a 301 yourself | the slash is part of every permalink of a site with `/%postname%/` |
| addresses.04 | a post by its slug alone (`/template-sticky/`): 301 to the post (WordPress guesses it) | a redirect per post slug from the export | bookmarks and old links lose the date part; a 404 here is a lost visitor |
| addresses.05 | a post under a wrong date (`/2000/01/01/<slug>/`): **404** | 404 | WordPress does not guess across dates; a port that redirects it answers differently |
| addresses.06 | `/page/1/` answers 200 with the first page (no redirect); `/page/<past the end>/` answers 404 | the same | the obvious "canonical" redirect is not what WordPress does |
| addresses.07 | `/feed` (no slash) answers 200 with the feed, `/?feed=rss2` too | serve the feed on both | a feed reader that stored the address without the slash keeps working |
| addresses.08 | an attachment address under a post answers 301 to the file in `uploads/` (attachment pages are off on this site) | a redirect per attachment from the export | the gallery links of an older site point there |
| addresses.09 | `/sitemap.xml` answers 301 to `/wp-sitemap.xml` | the same redirect and the sitemaps | search engines hold the old sitemap address |
| addresses.10 | `/About/` (another case of a page's address): 200, the page itself, no redirect | look pages up without case; serve the generated page (rewrite, not redirect) | WordPress compares page slugs without case; a 301 here is a different answer |
| addresses.11 | a slug with non-Latin letters: `Location` keeps WordPress's lower-case percent-encoding (`%ce%b5`) | build `Location` from the raw request target, lower-case the encoding | a framework's parsed URL re-encodes in upper case or decodes, and the target then differs |
| addresses.12 | the 301 of a moved address has an empty body and `Content-Type: text/html; charset=UTF-8` | answer redirects from a route handler with `new Response(null, { status: 301 })` | Next.js writes the target URL as the body of a redirect answered in `proxy.ts` |
| addresses.13 | `/2099/` (a date without posts): 404; `/category/blogroll/` (a category without posts): 200 "Nothing here" | the same split | WordPress treats an empty date archive as not found and an existing empty term as a page |
| addresses.14 | `/search/<q>/<rss2>/` (without `feed/`) is a search feed; `/search/feed/rss2/` searches for "feed" | match WordPress's rule `search/(.+)/(feed\|rdf\|rss\|rss2\|atom)/` before the generic feed rule | the generic `<listing>/feed/` rule answers 404 there |
| addresses.15 | the sticky post leads page 1 of the blog index (11 posts there) and keeps its date position on later pages | page the list in date order; put sticky posts in front of page 1 only | sorting sticky posts first for every page shifts every later page by one |
