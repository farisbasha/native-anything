---
name: rewrite-anything-react-vite-to-nextjs
description: Port a React app built with Vite and react-router (a single-page app) to the Next.js App Router one route at a time and check each state against the Vite original in the same headless Chrome (pixel first, structure second). Use when asked to migrate, rewrite or port a Vite React app to Next.js, or to check a Next.js page against a Vite page.
---

# rewrite-anything pack: React (Vite) to Next.js, checked in the same browser

Same method as the `vue-to-react` and `angular-to-react` packs (read `packs/vue-to-react/SKILL.md` for the capture and compare loop);
this file keeps what is different: a router becomes folders, and code that assumed "always in the browser" meets a server.

Status: three applications. The React + Vite + react-router RealWorld (Conduit) application (MIT, pinned in `examples/README.md`) was
ported as a static export (`output: "export"`), and an online tennis shop (`examples/tennis-shop`: data-router loaders, CSS Modules,
imported images, a sign-in cookie) runs with `next start` and server components that fetch. The third, the web client of Actual
Budget (`examples/api-react-vite-to-nextjs/actual-budget`: TypeScript, 1,160 source files, an engine in a web worker, descendant
route tables in 64 components, a strict content security policy) is client-only by design: its entry, routing and build were ported
and its components kept. All are checked in the same headless Chrome at a phone and a desktop size; the results and their limits are
in `proof/README.md`, `examples/tennis-shop/README.md` and `examples/api-react-vite-to-nextjs/actual-budget/README.md`. The pack's status itself comes from the proof ledger
(`rwa ledger show react-vite-to-nextjs`), not from this file.

Requirements: Node 20.9+ (Next 16), Chrome or Chromium (`CHROME_BIN`), the project's own package manager. Run `npx rewrite-anything doctor`.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the Vite app beyond the one recorded API-host line, a tolerance or an ignore rule to get a pass (K2, K4).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the unit you port.
Otherwise follow the method below and read the rule files in the table.

## Method

1. Read the router setup (`main.jsx`, route files): paths, params, layout elements, guards, hash or browser router, the route
   outside the shell. List what runs at load: `localStorage`, `window`, dates, random, `import.meta.env`.
2. Write a flow file, one state per route and the states that need input. A hash-routed original starts at `/#/login`;
   the port redirects old hash addresses itself (`routing.07`), so the same flow file serves both sides.
3. Capture the original twice at a phone and a desktop size (`--device galaxy-a22-5g`, `--device desktop-1280`).
4. Choose how it runs: `next start` (server pages may fetch at request time) or a static export (`output: "export"` toggled by an
   env var). Copy global CSS (same import order), `public/` and the third-party `<link>` tags unchanged; move the element rules out of
   CSS Modules (`styles.02`). Keep the old components, move them to `src/views/`.
5. Port route by route with `mappings/`: folders for routes, thin server pages (loaders become server fetches, `routing.15`),
   `"use client"` at the view, `next/link`, `useRouter`, a cookie session guarded on the server (`routing.16`), a `localStorage`
   session read after mount (`state.04`), absolute API host in an env var (`state.06`, `state.07`).
6. Build (for `next start`: with the API switched off, so nothing is frozen), capture the port with the same flow, compare with
   `--pixel` first and structure second, with noise floors. With a server, also `pageChecks`: the console (hydration errors) and the
   page without JavaScript for the states the server renders (`check.10`). Look at the original's signed-in captures (`check.09`).
7. Seed defects once and confirm each check fails them. Write down what is not covered.

## Rules in this pack

Ids are short; the full id is `react-vite-to-nextjs/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (6) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (10) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (9) |
| [mappings/routing-and-navigation.md](mappings/routing-and-navigation.md) | port, fix | navigation, routing | `routing.*` (19) |
| [mappings/data-and-state.md](mappings/data-and-state.md) | port, fix | data, state, auth | `state.*` (10) |
| [mappings/rendering-and-hydration.md](mappings/rendering-and-hydration.md) | port, fix | render, head, assets | `render.*` (10) |
| [mappings/styles-and-assets.md](mappings/styles-and-assets.md) | scaffold, port, fix | styles, assets | `styles.*` (6) |
| [mappings/build-and-config.md](mappings/build-and-config.md) | plan, scaffold, port, prove | build, config | `config.*` (11) |
| [mappings/what-the-check-sees.md](mappings/what-the-check-sees.md) | prove, fix | all | `check.*` (11) |

## What the check cannot see

The page after it settled is compared, plus, when the proof asks for them, the console and the page without JavaScript.
Not covered: behaviour beyond the flow's steps (submitting forms, deleting, signing out), scrolling, hover and focus, streaming and
caching, a session in `localStorage` on a direct load, location state across a full reload (`routing.19`), service workers, and
Tailwind and per-route titles, which no application uses (`useSearchParams` is served by the adapter of `routing.18`, unmeasured). Dynamic routes in an export hold only the pages `generateStaticParams` lists: say so in the report.

Pitfalls and rules with their evidence are in `mappings/`.
