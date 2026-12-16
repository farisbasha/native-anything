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

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the Angular app beyond the one recorded API-host line, a tolerance or an ignore rule to get a pass (K2, K4).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the
unit you port. Otherwise follow the method below and read the rule files in the table.

## Method

1. Read `app.routes.ts` (and every `loadChildren` file): routes, params, guards, resolvers, lazy components.
2. Write a flow file, one state per route plus the states that need input. Angular's default is path routing, so `start` is a
   path (`/article/sample`); the capture serves the built folder with a single-page fallback.
3. Capture the original twice at a phone and a desktop size (`--device galaxy-a22-5g`, `--device desktop-1280`).
4. Scaffold React with the same bundler idea (Vite). Copy global styles and `assets/` unchanged.
5. Port route by route with `mappings/`. Port services to hooks or plain modules, then components.
6. Capture the port with the same flow, compare with `--pixel` first and structure second, with noise floors.
7. Seed defects once and confirm each check fails them. Write down what is not covered.

## Rules in this pack

Ids are short; the full id is `angular-to-react/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (10) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (7) |
| [mappings/components-and-templates.md](mappings/components-and-templates.md) | port, fix | all | `components.*` (23) |
| [mappings/routing-and-forms.md](mappings/routing-and-forms.md) | port, fix | navigation, routing, forms | `routing.*` (19) |
| [mappings/state-and-rxjs.md](mappings/state-and-rxjs.md) | port, fix | state, data | `state.*` (17) |
| [mappings/styles-and-animations.md](mappings/styles-and-animations.md) | scaffold, port, fix | all | `styles.*` (10) |

## What the check cannot see

Template whitespace is condensed by the Angular compiler (`preserveWhitespaces: false`), so a gap that the original shows can
vanish from JSX. A pixel run finds it; a structural run may not. Behaviour (forms, guards, interceptors) needs its own tests.

Pitfalls and rules with their evidence are in `mappings/`.
