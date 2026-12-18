---
name: rewrite-anything-cra-to-vite
description: Move a Create React App application (react-scripts, CRACO or react-app-rewired) to Vite and check every state, sign-in and form flows included, against the original in the same headless Chrome. Use when asked to migrate, replace or port Create React App, react-scripts or CRACO to Vite, or to move its Jest tests to Vitest.
---

# rewrite-anything pack: Create React App to Vite, checked in the same browser

Same capture and compare loop as `packs/vue-to-react/SKILL.md`; this file keeps what is specific to Create React App and Vite.

Status: one application ported, Koa-React-Notes (MIT), pre-registered in `proof/PREREG.md`. Its local runs and planted defects are
in `proof/README.md`. The pack's status comes from the proof ledger (`rwa ledger show cra-to-vite`), not from this file.

Requirements: Node 20+, Chrome or Chromium (`CHROME_BIN`), the original's own build tools. Run `npx rewrite-anything doctor`.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
This is a build migration: keep the components, styles and assets as they are and change the configuration, the entry point and
the places that read build-time values (`per-unit.02`). Don't edit the original, a tolerance or an ignore rule to get a pass (K2, K4).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the unit you port.

## Method

1. Read the lockfile and the build wrapper: react-scripts version, CRACO or react-app-rewired and its config (`pre-port.04`). Build
   the original with its own toolchain; react-scripts with node-sass 4 needs node 14 for the build step only (`pre-port.01`).
2. List every `process.env.*` the code reads and every place that sets it (`pre-port.05`), and what the build emits besides the
   bundle (`pre-port.06`).
3. Write a flow file: one state per route, plus a state for every value that comes from the build (a request to the API address,
   a page that depends on the mode) and every form (empty, invalid, accepted) (`per-unit.05`).
4. Capture the original twice at a phone and a desktop size, with `--console`.
5. Scaffold Vite in place of react-scripts: `index.html` at the root (`html.*`), `vite.config.ts` with every alias and CSS option
   the wrapper had (`build.*`), renamed variables in code, `.env*` files and the build environment (`env.*`).
6. Move the tests to Vitest (`test.*`) and run the original's test files.
7. Capture the port with the same flow, compare with `--pixel` first and structure second, with noise floors. When the
   original used node-sass, diff the compiled CSS of both builds first: libsass and Dart Sass differ in ways no build error shows
   (`build.13`: on the first application every form label changed colour).
8. Seed defects of this migration (a variable renamed in code but not in the build, a missing CSS Modules convention, a relative
   `base`), and confirm each check fails them. Write down what is not covered.

## Rules in this pack

Ids are short; the full id is `cra-to-vite/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (4) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (5) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (6) |
| [mappings/env-and-html.md](mappings/env-and-html.md) | scaffold, port, fix | config | `env.*` (5), `html.*` (4) |
| [mappings/build.md](mappings/build.md) | scaffold, port, fix | build | `build.*` (13) |
| [mappings/tests.md](mappings/tests.md) | scaffold, port, fix | tests | `test.*` (5) |
| [mappings/not-exercised.md](mappings/not-exercised.md) | plan, port | all | `docs.*` (3), docs only |

## What the check cannot see

The dev server (its proxy, hot reload), the tests (run them separately), anything the build writes that the page never loads (a
service worker nothing registers, a broken favicon link), values that never reach the screen (a URL sent in a request body),
hover and focus styles, scrolling, and any behaviour the flow does not script.
