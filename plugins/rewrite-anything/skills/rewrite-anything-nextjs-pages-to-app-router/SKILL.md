---
name: rewrite-anything-nextjs-pages-to-app-router
description: Move a Next.js application from the Pages Router (pages/, getServerSideProps, _app, _document, next/head, next/router, pages/api) to the App Router (app/, server components, layouts, the Metadata API, next/navigation, route handlers) and prove that its pages look the same and its endpoints answer the same. Use when asked to migrate, port or upgrade a Next.js Pages Router application to the App Router.
---

# Next.js Pages Router to Next.js App Router

Move the application route by route from `pages/` to `app/`, keeping every component, hook, model, style and text, and
changing only what the router change needs: data functions become server pages, `_app`/`_document`/`getLayout` become
layouts, `next/head` becomes `metadata`, `next/router` becomes `next/navigation`, and `pages/api` handlers become route
handlers. A page is done when the web proof captures it the same on both sides at both viewports; an endpoint is done when the
API proof sends the same request to both and finds no difference in status, body, headers, cookies, rows or mail.

## Guardrails

- Do not change the original. It is the reference, built from its pinned commit.
- Port behaviour, not taste: keep the original's status codes, error texts, redirects (307 or 308) and its bugs.
- Upgrade `react` and `react-dom` to 19 with the move (Next.js 15: "The minimum versions of `react` and `react-dom` is now 19", https://nextjs.org/docs/app/guides/upgrading/version-15; its migration checklist asks that React "meet the React 19 requirements for the app's router") and keep every other library version.
- Leave no `pages/` folder at the end, or say in the mapping which routes stay there and why.
- Keep the Prisma schema, the seed and the environment the same on both sides; compare against a database reset before each run.
- Keep a `MAPPING.md` next to the port: every original file, the new file, every rule used.

## Method

1. **Inventory.** List every file under `pages/` with its data function (`getServerSideProps`, `getStaticProps`, none), its
   `getLayout`, its `next/head` use and its `redirect`/`notFound` results; list every `next/router` import outside `pages/`;
   list every `pages/api` route with its `req.method` switch; read `middleware.ts` and the `i18n`, `rewrites` and `headers` of
   `next.config.js`.
2. **Run the original once** with the proof's rig (Docker, PostgreSQL, the seed) and open each page you will compare.
3. **Root layout and providers first** (`pages-and-layouts.md`): `app/layout.tsx` from `_document` and `_app`, a client
   providers component, the global CSS, then one layout per `getLayout` group.
4. **Port one route at a time**: the page component behind `'use client'`, a server `page.tsx` that computes what the data
   function computed (`data-fetching.md`), the router hooks (`navigation.md`); then the API routes (`api-routes.md`).
5. **Compare.** Run the API proof (`scripts/api-proof/run.sh examples/api-<id> out`) and the web proof (`gate.sh`), read
   every finding, fix one cause at a time and log it in the port log.
6. **Report.** Keep both reports with the port; say what is not covered.

## Rules in this pack

Ids are short; the full id is `nextjs-pages-to-app-router/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (7) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (7) |
| [mappings/pages-and-layouts.md](mappings/pages-and-layouts.md) | port, fix | pages | `layout.*` (11) |
| [mappings/data-fetching.md](mappings/data-fetching.md) | port, fix | pages | `data.*` (6) |
| [mappings/navigation.md](mappings/navigation.md) | port, fix | pages | `nav.*` (7) |
| [mappings/api-routes.md](mappings/api-routes.md) | port, fix | api | `api.*` (10) |
| [mappings/i18n.md](mappings/i18n.md) | port, fix | pages | `i18n.*` (5) |
| [mappings/auth-and-deps.md](mappings/auth-and-deps.md) | port, fix | all | `auth.*` (3), `deps.*` (2) |
| [mappings/what-the-check-sees.md](mappings/what-the-check-sees.md) | prove, fix | pages | `check.*` (3) |
