# API proof: WordPress to Next.js, every old address

First line until a hosted run on `main` exists: **no result yet.**

The Theme Unit Test site (WordPress 7.2, Twenty Twenty-One) against its Next.js port, asked every one of the 1,272 addresses the
original answers (`packs/wordpress-to-nextjs/examples/theme-unit-test/urls.json`): status, `Content-Type`, `Location`, and the body
(HTML reduced to its facts by `page-facts.mjs`, feeds and sitemaps whole minus `<generator>`, media by hash). What is compared and
why is in the pre-registration, `packs/wordpress-to-nextjs/examples/theme-unit-test/PREREG.md`.

This folder holds only the rig. The port, the address list and the config are the web proof's
(`packs/wordpress-to-nextjs/examples/theme-unit-test/`), so both proofs judge the same port.

## Reproduce it

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-wordpress-to-nextjs out
```

Needs Docker, Node 22, curl and outside access to wordpress.org, GitHub and WordPress.com (the pinned theme, content and its media).
A run builds the original twice (once for the port's content export, once to judge against) and takes about 15 minutes.

## Licences

WordPress, the theme and the importer are GPL-2.0-or-later and the test content has no licence: all are fetched at their pins and
never committed. The port is GPL-2.0-or-later (it ports the theme's templates and styles), see its `LICENSE`. This folder is MIT.
