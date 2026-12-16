---
name: rewrite-anything-react-vite-to-nextjs
description: Port a React app built with Vite and react-router (a single-page app) to the Next.js App Router one route at a time and check each state against the Vite original in the same headless Chrome (pixel first, structure second). Use when asked to migrate, rewrite or port a Vite React app to Next.js, or to check a Next.js page against a Vite page.
---

# rewrite-anything pack: React (Vite) to Next.js, checked in the same browser

Same method as the `vue-to-react` and `angular-to-react` packs (read `packs/vue-to-react/SKILL.md` for the capture and compare loop);
this file keeps what is different: a router becomes folders, and code that assumed "always in the browser" meets a server.

Status: proven on one sample. The React + Vite + react-router RealWorld (Conduit) app (MIT, pinned in `examples/README.md`) was
ported with these mappings as a static export (`output: "export"`) and checked in the same headless Chrome at a phone and a
desktop size; the result and its limits are in `proof/README.md`. The pack's status itself comes from the proof ledger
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
4. Scaffold Next.js with `output: "export"` toggled by an env var. Copy global CSS (same import order), `public/` and the
   third-party `<link>` tags unchanged. Keep the old components, move them to `src/views/`.
5. Port route by route with `mappings/`: folders for routes, thin server pages, `"use client"` at the view, `next/link`,
   `useRouter`, the session read after mount (`state.04`), absolute API host in an env var (`state.06`).
6. Build the export (the API the dynamic routes list must be running), capture the port with the same flow, compare with
   `--pixel` first and structure second, with noise floors. Check the port's console for hydration warnings.
7. Seed defects once and confirm each check fails them. Write down what is not covered (pages created after the build,
   server rendering, `next start`).

## Rules in this pack

Ids are short; the full id is `react-vite-to-nextjs/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (8) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (8) |
| [mappings/routing-and-navigation.md](mappings/routing-and-navigation.md) | port, fix | navigation, routing | `routing.*` (13) |
| [mappings/data-and-state.md](mappings/data-and-state.md) | port, fix | data, state, auth | `state.*` (10) |
| [mappings/rendering-and-hydration.md](mappings/rendering-and-hydration.md) | port, fix | render, head, assets | `render.*` (8) |
| [mappings/styles-and-assets.md](mappings/styles-and-assets.md) | scaffold, port, fix | styles, assets | `styles.*` (6) |
| [mappings/build-and-config.md](mappings/build-and-config.md) | plan, scaffold, port, prove | build, config | `config.*` (6) |
| [mappings/what-the-check-sees.md](mappings/what-the-check-sees.md) | prove, fix | all | `check.*` (TODO) |

## What the check cannot see

Only the first paint after the page settled is compared: hydration warnings in the console, behaviour after the first
load (favourite, follow, publish, the redirect of a signed-out user), pages that exist only after the build, server
rendering of data and `next start` are not covered. Dynamic routes in an export hold only the pages `generateStaticParams`
lists: say so in the report.

Pitfalls and rules with their evidence are in `mappings/`.
