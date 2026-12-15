---
name: rewrite-anything-angular-to-react
description: Port an Angular (17 and later, standalone components and signals) app to React one route at a time and check each state against the Angular original in the same headless Chrome (pixel first, structure second). Use when asked to migrate, rewrite or port an Angular app to React, or to check a React page against an Angular page.
---

# rewrite-anything pack: Angular to React, checked in the same browser

Same method as the `vue-to-react` pack, with Angular's own mappings. Read `packs/vue-to-react/SKILL.md` for the capture and
compare loop; this file keeps only what differs.

Status: experimental and **unproven**. The mappings were written from the Angular documentation and from reading a real sample
(the Angular RealWorld app, MIT, pinned in `examples/README.md`). No Angular app has been ported with them and measured.
The first person to do so turns this pack into a verified one: see `proof/README.md`.

Requirements: Node 20+, Chrome or Chromium (`CHROME_BIN`), the project's own package manager. Run `npx rewrite-anything doctor`.

## Guardrails

Same as the Vue pack: do not edit the Angular app, copy its global styles and assets unchanged, pin the data (a mock API),
report failing states honestly, never widen tolerances.

Angular specifics:

- **A hard-coded API host** is common (`apiInterceptor` in the sample prefixes every URL). Reaching a mock needs a build-time
  substitution; say which file you changed and keep the change to that one line.
- **Zone.js and change detection are not part of the page.** The captured DOM after the first settle is what counts.
- **Component styles are emulated encapsulation.** Rules apply only to the component's own template; keep that with CSS modules.
- **SSR** (`@angular/ssr`) is out of scope: capture the client build.

## Method

1. Read `app.routes.ts` (and every `loadChildren` file): routes, params, guards, resolvers, lazy components.
2. Write a flow file, one state per route plus the states that need input. Angular's default is path routing, so `start` is a
   path (`/article/sample`); the capture serves the built folder with a single-page fallback.
3. Capture the original twice at a phone and a desktop size (`--device galaxy-a22-5g`, `--device desktop-1280`).
4. Scaffold React with the same bundler idea (Vite). Copy global styles and `assets/` unchanged.
5. Port route by route with `mappings/`. Port services to hooks or plain modules, then components.
6. Capture the port with the same flow, compare with `--pixel` first and structure second, with noise floors.
7. Seed defects once and confirm each check fails them. Write down what is not covered.

## What the check cannot see

Template whitespace is condensed by the Angular compiler (`preserveWhitespaces: false`), so a gap that the original shows can
vanish from JSX. A pixel run finds it; a structural run may not. Behaviour (forms, guards, interceptors) needs its own tests.

Pitfalls and rules with their evidence are in `mappings/`.
