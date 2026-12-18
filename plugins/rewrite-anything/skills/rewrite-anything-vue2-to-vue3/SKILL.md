---
name: rewrite-anything-vue2-to-vue3
description: Port a Vue 2 app to Vue 3 (Composition API, Pinia, Vue Router 4, Vite) one state at a time and check each state, including component v-model, .sync, listeners, route guards and store actions, against the Vue 2 original in the same headless Chrome. Use when asked to migrate, upgrade, rewrite or port a Vue 2 app (Vuex, Vue Router 3, Vue CLI) to Vue 3.
---

# rewrite-anything pack: Vue 2 to Vue 3, checked in the same browser

Same capture and compare loop as `packs/vue-to-react/SKILL.md`; this file keeps what is specific to Vue 2 and Vue 3.

Status: one application ported, the Real World Vue.js Boilerplate (MIT), pre-registered in `proof/PREREG.md`. Its local runs and
planted defects are in `proof/README.md`. The pack's status comes from the proof ledger (`rwa ledger show vue2-to-vue3`), not from
this file.

Requirements: Node 20+, Chrome or Chromium (`CHROME_BIN`), the original's own build tools. Run `npx rewrite-anything doctor`.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the Vue 2 app beyond recorded one-line substitutions (an API address, a dead or remote stylesheet), a tolerance or an
ignore rule to get a pass (K2, K4). Don't ship `@vue/compat`: it is a tool to find rules, not a target.

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the unit you port.

## Method

1. Read the lockfile: Vue 2.6 or 2.7, Vuex, Vue Router 3, the build tool (`pre-port.04`). Build the original with its own toolchain;
   Vue CLI 4 with node-sass needs node 14 for the build step only (`pre-port.01`).
2. List every removed API the code uses (`pre-port.05`) and who listens on a global bus (`pre-port.06`).
3. Write a flow file: one state per route, plus a state for every binding and behaviour: type into each component with `v-model`,
   change each `.sync` value, open and close each modal and menu, sign in and out, hit each guard, an unknown address (`per-unit.06`).
4. Capture the original twice at a phone and a desktop size, with `--console`.
5. Scaffold Vue 3 with Vite (`build.*`). Copy `index.html`'s links, the SCSS and the assets unchanged.
6. Port bottom-up: the app instance and plugins (`app.*`), stores (`store.*`), router (`router.*`), then components (`comp.*`).
   Keep each template and `<style>` as it is; change only what a rule names (`per-unit.05`).
7. Capture the port with the same flow, compare with `--pixel` first and structure second, with noise floors. Under the default
   frozen clock Vue 3 drops a parent's click handler after a child's (`check.01`): use `"clock": "running"` for such flows.
8. Seed defects, behaviour ones included (a binding that no longer updates, a guard that lets through), and confirm each check
   fails them. Write down what is not covered.

## Rules in this pack

Ids are short; the full id is `vue2-to-vue3/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (4) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (6) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (6) |
| [mappings/app-and-plugins.md](mappings/app-and-plugins.md) | port, fix | all | `app.*` (9) |
| [mappings/components.md](mappings/components.md) | port, fix | all | `comp.*` (16) |
| [mappings/router-and-store.md](mappings/router-and-store.md) | port, fix | all | `router.*` (11), `store.*` (6) |
| [mappings/build.md](mappings/build.md) | scaffold, port, fix | all | `build.*` (10) |
| [mappings/removed-apis.md](mappings/removed-apis.md) | port, fix | all | `removed.*` (4), docs only |
| [mappings/what-the-check-sees.md](mappings/what-the-check-sees.md) | port, prove, fix | all | `check.*` (3) |

## What the check cannot see

Transitions (captures switch them off, so renamed `.x-enter` classes are invisible), hover and focus styles, scrolling,
`console.log` output, and any behaviour the flow does not script. A binding that only changes after user input is invisible unless
a flow state performs that input.
