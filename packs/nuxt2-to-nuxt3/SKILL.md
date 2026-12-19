---
name: rewrite-anything-nuxt2-to-nuxt3
description: Port a server-rendered Nuxt 2 app (Vue 2, Vuex, fetch/asyncData, serverMiddleware, plugins, head) to Nuxt 3 (Vue 3, Pinia, useAsyncData, Nitro server routes, useHead, definePageMeta) one state at a time, and check each page in the same headless Chrome, with and without JavaScript, plus the server routes with an API proof. Use when asked to migrate, upgrade, rewrite or port a Nuxt 2 app to Nuxt 3.
---

# rewrite-anything pack: Nuxt 2 to Nuxt 3, checked in the same browser and on the wire

Same capture and compare loop as `packs/vue2-to-vue3/SKILL.md` (its component, router and store rules apply to the Vue part);
this file keeps what is specific to Nuxt: server rendering, data loading, server routes and modules.

Status: one application pre-registered, Nuxt Hacker News (MIT), in `proof/PREREG.md`. The pack's status comes from the proof
ledger (`rwa ledger show nuxt2-to-nuxt3`), not from this file.

Requirements: Node 20+, Docker, Chrome or Chromium (`CHROME_BIN`). Run `npx rewrite-anything doctor`.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the Nuxt 2 app beyond recorded one-line substitutions (an upstream API address), a tolerance or an ignore rule to
get a pass (K2, K4). Don't ship `@nuxt/bridge` or `@vue/compat`.

## Method

1. Build and start the original with its own toolchain (`pre-port.01`); point its upstream at an offline mock (`pre-port.03`) and
   fix the server's clock with the page's (`pre-port.04`).
2. List the Nuxt 2 hooks and options in use (`pre-port.05`); call each server route with bad input (`pre-port.06`).
3. Write a flow: one deep link per page, one client navigation per page (`per-unit.06`), every error page, every toggle. Mark the
   pages that must render on the server for `pageChecks.withoutJavaScript`.
4. Scaffold Nuxt 3: `nuxt.config.ts`, `app.vue`, `layouts/`, `pages/` with the new file names (`pages.*`), `@pinia/nuxt`.
5. Port bottom-up: server routes (`server.*`), the store (`store.*`), plugins and filters (`plugins.*`), pages and their data
   loading (`data.*`), head and config (`head.*`, `config.*`). Keep each template and `<style>`; change only what a rule names.
6. Capture the port with the same flow; compare pixels, structure, console and the page without JavaScript. Run the API proof on
   the server routes.
7. Plant defects, the Nuxt ones included (data loaded only in the browser, a dropped `validate`, a server route that answers only
   GET), and confirm each check fails them. Write down what is not covered.

## Rules in this pack

Ids are short; the full id is `nuxt2-to-nuxt3/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (6) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (7) |
| [mappings/data-fetching.md](mappings/data-fetching.md) | port, fix | all | `data.*` (7) |
| [mappings/pages-and-routing.md](mappings/pages-and-routing.md) | port, fix | all | `pages.*` (6) |
| [mappings/plugins-and-store.md](mappings/plugins-and-store.md) | port, fix | all | `plugins.*` (4), `store.*` (3) |
| [mappings/server-routes.md](mappings/server-routes.md) | port, fix | all | `server.*` (5) |
| [mappings/head-and-config.md](mappings/head-and-config.md) | scaffold, port, fix | all | `head.*` (3), `config.*` (3) |
| [mappings/components-and-build.md](mappings/components-and-build.md) | scaffold, port, fix | all | `build.*` (1), `comp.*` (3), `pages.*` (2) |

## What the check cannot see

The document head (title, meta, canonical link), service workers and manifests, the progress bar while a page loads,
transitions (captures switch them off), hover styles, and any behaviour the flow does not script. A page that loads its data in the
browser looks the same once settled: only `withoutJavaScript` shows it.
