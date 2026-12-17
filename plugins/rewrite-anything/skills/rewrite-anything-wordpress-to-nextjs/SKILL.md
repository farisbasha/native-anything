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
2. **Pre-register.** Pick the page states (two viewports) and freeze the address list before the first line of the port.
3. **Export.** Run the content export against the original: settings, posts and pages with their rendered content, terms, authors, comments,
   menus, attachments with alt text and sizes. Copy `wp-content/uploads` with it.
4. **Scaffold.** Next.js App Router, one route per template of the theme (index, single, page, archive, search, 404), pages generated at
   build time from the export, `next start` for redirects, search and feeds. Load the theme's stylesheet unchanged.
5. **Port one template at a time.** Write the markup the theme writes, then the addresses of that template (`mappings/addresses.md`).
6. **Check loop.** `rwa prove api` over the address list (the facts normaliser of the example), then the web capture and compare. Fix one
   cause per run.
7. **Planted defects.** Put each defect of the pre-registration into a copy of the port and confirm the check it names catches it.

## Rules in this pack

Ids are short; the full id is `wordpress-to-nextjs/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (3) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (6) |
| [mappings/addresses.md](mappings/addresses.md) | plan, port, fix | all | `addresses.*` (9) |
