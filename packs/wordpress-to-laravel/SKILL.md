---
name: rewrite-anything-wordpress-to-laravel
description: Move a WordPress site (posts, pages, archives, feeds, sitemaps, menus, a classic theme) to a Laravel application with Blade views that no longer needs WordPress, and check every old address and every page against the running original. Use when asked to migrate, rewrite or port a WordPress site to Laravel, or to move a site off WordPress and keep PHP.
---

# WordPress to Laravel

Export the site's content once into the new application's own files, rebuild the theme's PHP templates as Blade views that write
the same markup, answer every old address of the site the way WordPress did (the same page with 200, the same 301 target, the
same 404), with the same behaviour headers, and prove it two ways against the running original: every address with
`rwa prove api`, the pages with the web capture and compare. A template is done when its addresses and its states pass.

Status: experimental, proof pending. The first application is pre-registered in [proof/PREREG.md](proof/PREREG.md); the port is
[examples/theme-unit-test/port](examples/theme-unit-test/port). The pack's
status comes from the proof ledger (`rwa ledger show wordpress-to-laravel`), not from this file.

Requirements: Docker (the original runs in containers), PHP 8.3 and Composer inside the port's image, Chrome or Chromium
(`CHROME_BIN`) for the web proof.

## Guardrails

- Do not change the original beyond the setup the pre-registration lists. It is the reference.
- Content leaves WordPress as data: the export of `packs/wordpress-to-nextjs/snippets/wp-export.php`. Never call WordPress from the
  new application.
- Laravel's defaults are not WordPress's: no session, no cookies, no default `Cache-Control`, no trailing-slash redirect, 301 not
  302 (`mappings/http.md`). Check every answer's headers, not only its body.
- Old addresses are part of the site. Never drop one from the list to get a pass.

## Method

1. **Inventory and pre-register.** Reuse a proven original and its address list when one exists
   (`packs/wordpress-to-nextjs/examples/theme-unit-test/`); otherwise follow that pack's steps 1 and 2.
2. **Export.** `prepare-port.sh` of that pack: the content export, the uploads, the theme's stylesheet and WordPress's block styles.
3. **Scaffold.** Laravel with Blade, served by Apache and mod_php like the original; no `web` middleware group; one catch-all
   route whose resolver reads the raw request target; a middleware that sets the behaviour headers.
4. **Port one template at a time.** Blade views with the markup the theme prints, then the addresses of that template, then its feeds.
5. **Check loop.** The hosted proofs; fix one cause per run and log it in `proof/PORT-LOG.md`.
6. **Planted defects.** Put each defect of the pre-registration into a copy of the port and confirm the check it names catches it.

## Rules in this pack

Ids are short; the full id is `wordpress-to-laravel/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (4) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (5) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (4) |
| [mappings/http.md](mappings/http.md) | port, fix | http | `http.*` (5) |
| [mappings/laravel-server.md](mappings/laravel-server.md) | scaffold, port, fix | http | `routes.*` (2), `http.*` (2), `blade.*` (3), `runtime.*` (2) |
