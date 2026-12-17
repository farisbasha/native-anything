---
name: rewrite-anything-angularjs-to-react
description: Port an AngularJS (1.x) app to React one state at a time and check each state, including typed forms, validation errors and key handlers, against the AngularJS original in the same headless Chrome. Use when asked to migrate, rewrite or port an AngularJS (angular.js, ui-router, ngRoute) app to React.
---

# rewrite-anything pack: AngularJS to React, checked in the same browser

Same capture and compare loop as `packs/vue-to-react/SKILL.md`; this file keeps what is specific to AngularJS 1.x.

Status: one application ported, the AngularJS RealWorld app (MIT), pre-registered in `examples/conduit/PREREG.md`. Its first
local run passed 36 of 36 states at 0 px and its seeded defects are in `proof/README.md`. The pack's status comes from the proof
ledger (`rwa ledger show angularjs-to-react`), not from this file.

Requirements: Node 20+, Chrome or Chromium (`CHROME_BIN`), the original's own build tools. Run `npx rewrite-anything doctor`.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the AngularJS app beyond recorded one-line substitutions (API host, a dead stylesheet host), a tolerance or an
ignore rule to get a pass (K2, K4).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the unit you port.

## Method

1. Find the installed AngularJS version (`pre-port.01`). Build the original with its own tools; an old gulp may need an old node
   for the build step only.
2. Read the router config (`$stateProvider` or `$routeProvider`): states, params, `resolve`, redirects, `otherwise`. Most AngularJS
   apps use hash addresses (`#/path`); keep them (`routing.01`).
3. Write a flow file: one state per route, plus a state for every behaviour (typed forms, the API's validation errors, Enter in a
   field, pagination, redirects). Use `keys` and `press` for code that listens to the keyboard (`forms.04`).
4. Capture the original twice at a phone and a desktop size, with `--console`.
5. Scaffold React with Vite. Copy the stylesheet and assets unchanged; keep the `<link>` tags for third-party fonts and icons.
6. Port services to modules (one fetch wrapper for the interceptors, `http.02`), then components bottom-up with `mappings/`.
   Reproduce the DOM the original renders: host elements, `ng-hide` instead of removal, text with its whitespace.
7. Capture the port with the same flow, compare with `--pixel` first and structure second, with noise floors.
8. Seed defects, behaviour ones included, and confirm each check fails them. Write down what is not covered.

## Rules in this pack

Ids are short; the full id is `angularjs-to-react/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (6) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (7) |
| [mappings/components-and-directives.md](mappings/components-and-directives.md) | port, fix | all | `components.*` (17) |
| [mappings/routing-and-http.md](mappings/routing-and-http.md) | port, fix | all | `routing.*` (10), `http.*` (7) |
| [mappings/forms.md](mappings/forms.md) | port, fix | all | `forms.*` (8) |
| [mappings/what-the-check-sees.md](mappings/what-the-check-sees.md) | port, prove, fix | all | `check.*` (9) |

## What the check cannot see

Scrolling, hover and focus styles, animations, and any behaviour the flow does not script. A watch or an event that only fires
after a user action is invisible unless a flow state performs that action.
