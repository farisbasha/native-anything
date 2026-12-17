---
name: rewrite-anything-nextjs-to-laravel
description: Port a full-stack Next.js App Router application (pages, layouts, server components, server actions, route handlers, middleware, a session cookie, a SQL database) into one Laravel application, and prove both halves against the original with the web proof (pages) and the API proof (endpoints and form submissions). Use when asked to migrate, rewrite or port a Next.js application to Laravel, or to check a Laravel port of one.
---

# rewrite-anything pack: full-stack Next.js to Laravel

One Laravel application replaces the whole Next.js application. Two judges decide: the web proof compares every page state in the same
browser at a phone and a desktop size, and the API proof replays every route handler and every server action against both and compares
responses, cookies and database rows. The pack's status needs both (`surfaces: [web, api]`).

Status: experimental. First application: `nextjs/saas-starter` (MIT), ported to Laravel 12 + Inertia 2 + React 19. Its numbers and
limits are in `proof/README.md`; every place this pack was wrong or silent during that port is in `proof/PORT-LOG.md`. The status
itself comes from the proof ledger (`rwa ledger show nextjs-to-laravel`), not from this file.

Requirements: PHP 8.2+ with `pdo_pgsql`, Composer, Node 22, Docker for the proofs, Chrome or Chromium (`CHROME_BIN`). Run
`npx rewrite-anything doctor`.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, widen a tolerance, add a waiver or an ignore rule to get a pass, or "fix" a bug of the original (K2, K4).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the unit you port.

## Method

1. **Inventory.** List page folders, layouts, `'use client'` files, server actions (`'use server'`), route handlers, `middleware.ts`
   and its matcher, the session cookie, environment variables, third-party calls (build time too), the ORM schema and migrations.
2. **Choose the shape** (`mappings/stack-choice.md`): Blade for a server-rendered original, Inertia + React for a client-heavy one.
3. **Run the original once, untouched.** Environment variables and test doubles only (`check.06`). Make the seed dump (`data.06`).
   Capture it twice at both viewports with waits for streamed pages (`check.02`); the two runs must agree.
4. **Fix the lists.** Write the flow (one state per screen and per form result) and the request list (every handler and action,
   success and each error). Do not change them once the port starts.
5. **Scaffold Laravel.** Migration with the same schema (`data.01` to `data.04`, check with `pg_dump`), the global middleware
   trimmed (`http.02`, `http.04`, `validation.02`), the session helper (`auth.01` to `auth.05`), the Blade root view and the
   Vite build with the original's CSS and fonts (`styles.01`, `styles.02`).
6. **Port one unit at a time.** Pages (`routing.*`), actions (`actions.*`, `validation.*`), handlers (`http.*`). Run its states
   and requests, fix one cause per run, log where the pack was wrong.
7. **Prove.** API proof with `normalise.cookies` and `x-action-redirect` (`check.07`); web proof with `originalServer`,
   `portServer` and `reset` (`check.04`). Plant defects on both and report caught and missed with the reason for each miss.

## Rules in this pack

Ids are short; the full id is `nextjs-to-laravel/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (8) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (7) |
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (6) |
| [mappings/stack-choice.md](mappings/stack-choice.md) | plan, scaffold | all | `choose.*` (5) |
| [mappings/routing-and-pages.md](mappings/routing-and-pages.md) | port, fix | routing, pages | `routing.*` (8) |
| [mappings/actions.md](mappings/actions.md) | port, fix | actions, forms | `actions.*` (7) |
| [mappings/http.md](mappings/http.md) | port, fix | all | `http.*` (7) |
| [mappings/auth-and-sessions.md](mappings/auth-and-sessions.md) | port, fix | auth | `auth.*` (7) |
| [mappings/data-and-schema.md](mappings/data-and-schema.md) | scaffold, port, fix | data | `data.*` (7) |
| [mappings/validation.md](mappings/validation.md) | port, fix | forms, actions | `validation.*` (5) |
| [mappings/rendering-and-styles.md](mappings/rendering-and-styles.md) | scaffold, port, fix | render, styles, assets | `styles.*` (3), `render.*` (4) |
| [mappings/what-the-check-sees.md](mappings/what-the-check-sees.md) | prove, fix | all | `check.*` (10) |

## What the proofs cannot see

The HTML the server sends (an Inertia port renders in the browser), Stripe-hosted pages, webhooks with a valid signature, hover, focus,
scrolling and animation after the first frame, other browsers, load. Say so in the report.
