# API proof: WordPress to Laravel, every old address

First line until a hosted run on `main` exists: **no result yet.**

The Theme Unit Test site (WordPress 7.2, Twenty Twenty-One) against its Laravel port, asked every one of the 1,272 addresses the
original answers (`packs/wordpress-to-nextjs/examples/theme-unit-test/urls.json`): status, the behaviour headers (`Content-Type`,
`Location`, `Cache-Control`, `Expires`, `Vary`, `Accept-Ranges`, cookies, ...) and the body (HTML reduced to its facts by
`page-facts.mjs`, feeds and sitemaps whole minus `<generator>`, media by hash). What is compared and why:
`packs/wordpress-to-laravel/proof/PREREG.md`.

This folder holds only the rig. The port and the config are the web proof's (`packs/wordpress-to-laravel/examples/theme-unit-test/`),
and the original is wordpress-to-nextjs's, so both proofs judge the same port against the same original.

## Reproduce it

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-wordpress-to-laravel out
```

Needs Docker, Node 22, curl and outside access to wordpress.org, GitHub, WordPress.com and Packagist. A run builds the original
twice (once for the port's content export, once to judge against).

## Licences

WordPress, the theme and the importer are GPL-2.0-or-later and the test content has no licence: all are fetched at their pins and
never committed. The port is GPL-2.0-or-later (it ports the theme's templates and WordPress's feed templates), see its `LICENSE`.
This folder is MIT.
