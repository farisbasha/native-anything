# Theme Unit Test site, ported from WordPress to Next.js

The Next.js application of the `wordpress-to-nextjs` proof: the WordPress Theme Unit Test site (Twenty Twenty-One) rebuilt as
React server components, its pages generated at build time from the content export and served by `next start`, every old address
answered the way WordPress answered it (`proxy.ts`, `lib/route.ts`), feeds and sitemaps written as WordPress writes them
(`lib/feeds.ts`).

**Licence: GPL-2.0-or-later (see LICENSE)**, unlike the rest of rewrite-anything (MIT): the port reproduces the markup, styles,
icons and feed whitespace of Twenty Twenty-One and of WordPress's own templates, which are GPL, and a port of GPL code may be a
derivative work. Nothing in this folder is copied into the pack's rules or into the tool.

Not in the repository, made at build time by `../prepare-port.sh`: `content/` (the export of a fresh build of the original; the
test content has no licence that would allow committing it), `public/wp-content/` and `public/wp-includes/` (the pinned theme's and
WordPress's files).

```bash
../prepare-port.sh .          # needs Docker: builds the original, exports it, copies the theme and WordPress files
npm ci && SITE_URL=http://127.0.0.1:18110 npm run build
SITE_URL=http://127.0.0.1:18110 npx next start -p 18110 -H 127.0.0.1
```
