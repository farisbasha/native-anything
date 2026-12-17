# Mappings and their evidence

Every mapping in this pack must point at evidence: a proof run, a sample port, or an upstream doc.
A mapping without evidence is a guess and does not belong here.

| Mapping | What it covers | Evidence |
|---|---|---|
| [addresses.md](addresses.md) | old addresses, redirects and their status codes | [examples/theme-unit-test/urls.json](../examples/theme-unit-test/urls.json) (the original's answers); [Next.js docs, redirects](https://github.com/vercel/next.js/blob/canary/docs/01-app/03-api-reference/05-config/01-next-config-js/redirects.mdx) |
| [content-export.md](content-export.md) | exporting the content, the request context of WordPress's rendering | [snippets/wp-export.php](../snippets/wp-export.php), [snippets/wp-content-from-pages.mjs](../snippets/wp-content-from-pages.mjs), [PORT-LOG entry 11](../examples/theme-unit-test/PORT-LOG.md) |
| [templates-and-styles.md](templates-and-styles.md) | the theme's templates as React components, images, menus, comments, styles | [port/components/theme.tsx](../examples/theme-unit-test/port/components/theme.tsx), [Twenty Twenty-One 2.9](https://wordpress.org/themes/twentytwentyone/), [nav-menu-template.php at 7.2](https://github.com/WordPress/wordpress-develop/blob/7.2.0/src/wp-includes/nav-menu-template.php) |
| [feeds-and-sitemaps.md](feeds-and-sitemaps.md) | feeds and sitemaps byte for byte | [port/lib/feeds.ts](../examples/theme-unit-test/port/lib/feeds.ts), [feed-rss2.php at 7.2](https://github.com/WordPress/wordpress-develop/blob/7.2.0/src/wp-includes/feed-rss2.php), [media.php (loading optimisation) at 7.2](https://github.com/WordPress/wordpress-develop/blob/7.2.0/src/wp-includes/media.php) |
| [nextjs-server.md](nextjs-server.md) | Next.js 16 traps of the server side | [port/proxy.ts](../examples/theme-unit-test/port/proxy.ts), [PORT-LOG entries 5 to 8](../examples/theme-unit-test/PORT-LOG.md) |

