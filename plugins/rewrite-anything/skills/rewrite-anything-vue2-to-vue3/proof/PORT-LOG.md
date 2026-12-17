# Port log: vue2-to-vue3

Written while you port, not after. Each time the original surprised you, the pack was silent or wrong, or a proof run
found a difference, add one entry. Then turn the entries that will happen again into rules (card
`harness/contrib/pack/3-port.md`). `rwa pack done vue2-to-vue3` checks this file.

## What I read

- Before the port: every file under `src/` of zmts/beauty-vuejs-boilerplate at `a6f8b7a0`, its `package.json`, lockfile,
  `vue.config.js` and `public/index.html`; the source of zmts/supra-api-nodejs (auth actions, `ListPostsAction`, `BaseController`
  validation, `QueryMiddleware`, `CorsMiddleware`, error responses) for the mock; the Vue 3 migration guide pages linked in
  `mappings/README.md`, the Vue Router 4 migration page and Pinia's Vuex migration page.

## Log

<!-- At least three entries. One line each is enough: what happened, the evidence (a file, a finding, a run), what you did. -->

- 1. Before the port: node-sass 4.14.1 has no binding for node 22 or for arm64, and the judge installs with scripts off. The build
  runs Vue CLI under node 14.21.3 with the binding passed through `SASS_BINARY_PATH`, both fetched and checked by sha256
  (`examples/beauty-boilerplate/build-original.sh`). Rule: `pre-port.01`.
- 2. Before the port: a first search for `$bus`, `$emit` with an unescaped `$` in a regular expression found nothing, although
  `UiToast.vue` emits `remove`. A fixed-string search shows `$bus` installed in `plugins/globalEventBus.js` and used nowhere. Rules:
  `pre-port.05`, `pre-port.06`.

## Turned into rules

<!-- The rule ids (as in mappings/ or checklists/) that these entries became, one per line: `routing.03: from entry 2`. -->

- pre-port.01: from entry 1
- pre-port.05: from entry 2
- pre-port.06: from entry 2

## Not turned into rules

- TODO(pack) entries that are one-off quirks of this application, and why they stay here
