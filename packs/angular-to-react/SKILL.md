---
name: rewrite-anything-angular-to-react
description: Port an Angular (17 and later, standalone components and signals) app to React one route at a time and check each state against the Angular original in the same headless Chrome (pixel first, structure second). Use when asked to migrate, rewrite or port an Angular app to React, or to check a React page against an Angular page.
---

# rewrite-anything pack: Angular to React, checked in the same browser

Same method as the `vue-to-react` pack, with Angular's own mappings. Read `packs/vue-to-react/SKILL.md` for the capture and
compare loop; this file keeps only what differs.

Status: proven on one sample. The Angular RealWorld app (MIT, pinned in `examples/README.md`) was ported to React with these
mappings and checked in the same headless Chrome at a phone and a desktop size; the result and its limits are in
`proof/README.md`. The pack's status itself comes from the proof ledger (`rwa ledger show angular-to-react`), not from this file.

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
4. Scaffold React with the same bundler idea (Vite). Copy global styles and `assets/` unchanged, keep `<base href>` and the
   same relative asset URLs, and keep the `<link>` tags for third-party fonts and icons.
5. Port route by route with `mappings/`. Port services to hooks or plain modules, then components. Keep the host elements
   (`<app-...>`) and write every text with the spaces and the text nodes the Angular template has
   (`mappings/what-the-check-sees.md`).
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
| [mappings/what-the-check-sees.md](mappings/what-the-check-sees.md) | prove, fix | all | `check.*` (13) |
| [mappings/styles-and-animations.md](mappings/styles-and-animations.md) | scaffold, port, fix | all | `styles.*` (10) |

## What the check cannot see

Template whitespace is condensed by the Angular compiler (`preserveWhitespaces: false`), so a gap that the original shows can
vanish from JSX, and an interpolation next to text is ONE text node where JSX makes several. The strict pixel run (budget = the
original's own noise, 0 px) finds both; the structural run missed both, and the default pixel run missed the split text node
(`proof/README.md`, seeded defects). Behaviour after the first paint (forms, guards, interceptors) needs its own tests.

Pitfalls and rules with their evidence are in `mappings/`.
