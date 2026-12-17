---
name: rewrite-anything-wordpress-to-nextjs
description: Move a WordPress site (posts, pages, archives, feeds, sitemaps, menus, a classic theme) to a Next.js application that no longer needs WordPress, and check every old address and every page against the running original. Use when asked to migrate, rewrite or port a WordPress site to Next.js or React, or to move a site off WordPress.
---

# WordPress to Next.js

Export the site's content once into the new application's own files, rebuild the theme's templates as React components that write
the same markup, answer every old address of the site the way WordPress did (the same page with 200, or the same 301 target), and
prove it two ways against the running original: every address with `rwa prove api`, the pages with the web capture and compare.
A template is done when its addresses and its states pass.

Status: experimental, proof pending. The first application is pre-registered in
[examples/theme-unit-test/PREREG.md](examples/theme-unit-test/PREREG.md); the port is not written yet. The pack's status comes from
the proof ledger (`rwa ledger show wordpress-to-nextjs`), not from this file.

Requirements: Docker (the original runs in containers), Node 20.9+ (Next 16), Chrome or Chromium (`CHROME_BIN`).

## Guardrails

- Do not change the original beyond the setup the pre-registration lists (comments closed, avatars off, frozen dates). It is the reference.
- Content leaves WordPress as data. Never call WordPress from the new application at build or request time; that is a different pack
  (headless WordPress).
- WordPress, most themes and most content are GPL or unlicensed: the new application's code is yours, the theme's stylesheet and the content
  are the site owner's. Do not paste theme PHP into the port; write the components from the markup the site renders.
- Old addresses are part of the site. Never drop one from the list to get a pass; a removed address is a decision the owner signs.

## Method

1. **Inventory.** Build the original (`examples/theme-unit-test/site.sh build`), start it, and list every address it answers with
   `crawl.mjs` and the old-address variants (`variants.php`): status, `Location`, `Content-Type`. Write down what you leave out and why.
   Ask the original against itself (`rwa prove api`, a second base URL): every difference there is randomness in the original to fix
   in its setup first (a shuffled gallery, two terms with one name), never in the port.
2. **Pre-register.** Pick the page states (two viewports) and freeze the address list before the first line of the port.
3. **Export.** `wp eval-file snippets/wp-export.php content.json`, then the feeds pass (one process per post), then
   `snippets/wp-content-from-pages.mjs` for the content as WordPress serves it (`mappings/content-export.md`). Copy
   `wp-content/uploads`. Keep a mirror of every answer (`mirror.mjs`): it lets you port and compare without WordPress running.
4. **Scaffold.** Next.js App Router: a root layout that reads the address and writes the body classes, a catch-all page generated at
   build time from the export, `proxy.ts` for redirects and rewrites, a dynamic route for query addresses and searches, a route
   handler for redirects, 404s, feeds and sitemaps (`mappings/nextjs-server.md`). Load the theme's and WordPress's CSS unchanged.
5. **Port one template at a time.** Write the markup the theme writes (`mappings/templates-and-styles.md`), then the addresses of that
   template (`mappings/addresses.md`), then its feeds (`mappings/feeds-and-sitemaps.md`).
6. **Check loop.** Compare every address with the mirror the way the API proof does (`page-facts.mjs` for HTML, feeds byte for byte),
   then a structural diff of one page's body, then captures of both sides at the same address. Fix one cause per run and log it.
7. **Planted defects.** Put each defect of the pre-registration into a copy of the port (`examples/api-wordpress-to-nextjs/rig/mutants.json`)
   and confirm the check it names catches it.

## Rules in this pack

Ids are short; the full id is `wordpress-to-nextjs/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (3) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (6) |
| [mappings/addresses.md](mappings/addresses.md) | plan, port, fix | all | `addresses.*` (15) |
| [mappings/content-export.md](mappings/content-export.md) | plan, scaffold, port, fix | all | `export.*` (8) |
| [mappings/templates-and-styles.md](mappings/templates-and-styles.md) | port, fix | all | `templates.*` (8) |
| [mappings/feeds-and-sitemaps.md](mappings/feeds-and-sitemaps.md) | port, fix | all | `feeds.*` (7) |
| [mappings/nextjs-server.md](mappings/nextjs-server.md) | scaffold, port, fix | all | `server.*` (6) |