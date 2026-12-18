# Port log: vue2-to-vue3

Written while you port, not after. Each time the original surprised you, the pack was silent or wrong, or a proof run
found a difference, add one entry. Then turn the entries that will happen again into rules (card
`harness/contrib/pack/3-port.md`). `rwa pack done vue2-to-vue3` checks this file.

## What I read

- Before the port: every file under `src/` of zmts/beauty-vuejs-boilerplate at `a6f8b7a0`, its `package.json`, lockfile,
  `vue.config.js` and `public/index.html`; the source of zmts/supra-api-nodejs (auth actions, `ListPostsAction`, `BaseController`
  validation, `QueryMiddleware`, `CorsMiddleware`, error responses) for the mock; the Vue 3 migration guide pages linked in
  `mappings/README.md`, the Vue Router 4 migration page and Pinia's Vuex migration page.
- During the port: the warnings of the migration build (`@vue/compat` 3.5.47, `compatConfig: { MODE: 2 }`) on a throwaway copy of
  the original (Vite, Vue Router 4.6.5, Vuex 4.1.0, never committed), driven through all 21 states of the flow at desktop size with
  Chrome's console log; the Vue Router 4.6.5 source of `RouterLink` (active classes, `aria-current`).

## Log

<!-- At least three entries. One line each is enough: what happened, the evidence (a file, a finding, a run), what you did. -->

- 1. Before the port: node-sass 4.14.1 has no binding for node 22 or for arm64, and the judge installs with scripts off. The build
  runs Vue CLI under node 14.21.3 with the binding passed through `SASS_BINARY_PATH`, both fetched and checked by sha256
  (`examples/beauty-boilerplate/build-original.sh`). Rule: `pre-port.01`.
- 2. Before the port: a first search for `$bus`, `$emit` with an unescaped `$` in a regular expression found nothing, although
  `UiToast.vue` emits `remove`. A fixed-string search shows `$bus` installed in `plugins/globalEventBus.js` and used nowhere. Rules:
  `pre-port.05`, `pre-port.06`.
- 3. Migration build, first boot: `new Vue({ router, store, render })` with a Vue Router 4 router and a Vuex 4 store renders
  nothing usable: `[Vue warn]: Failed to resolve component: router-view`, `Property "$store" was accessed during render but is not
  defined`, then `TypeError: Cannot read properties of undefined (reading 'state')`. The `router` and `store` options are Vue 2 plugin
  injection; Vue 3 plugins are installed with `app.use`. Moved to `createApp(...).use(router).use(store)`. Rule: `app.01` (made
  stronger: the options are silently ignored).
- 4. Migration build, all 21 states: deprecation ids seen (count over the run): `RENDER_FUNCTION` 42, `INSTANCE_LISTENERS` 39
  (`UiBaseIcon`, `UiInputText`, `UiCheckbox`), `COMPONENT_V_MODEL` 26 (`UiInputText`, `UiCheckbox`), `OPTIONS_BEFORE_DESTROY` 21 (the
  root), `INSTANCE_EVENT_HOOKS` 21 (`UiOnClickOutside`), `GLOBAL_PROTOTYPE` 21 (`$bus`), `GLOBAL_MOUNT` 21, `ATTR_FALSE_VALUE` 13
  (`checked` bound to `false` on `UiCheckbox`), and `[Vue Router warn]: <router-view> can no longer be used directly inside
  <transition>` 23. Rules: `comp.04` (INSTANCE_LISTENERS), `comp.01`/`comp.02` (COMPONENT_V_MODEL), `comp.12`
  (OPTIONS_BEFORE_DESTROY), `comp.11` (INSTANCE_EVENT_HOOKS), `app.03` (GLOBAL_PROTOTYPE), `app.01` (GLOBAL_MOUNT), `router.08`,
  new `comp.16` (ATTR_FALSE_VALUE). No warning for `.sync` (the compiler rewrote it without a runtime warning) or for the
  transition classes: the migration build is silent on both, so a list of its warnings is not a list of what to change.
- 5. Migration build: `UiBaseMenuDropdown` threw `TypeError: Cannot read properties of undefined (reading 'tag')` in `mounted` in all
  21 states, even under compat: `$slots.default[0].tag` has no compat shim. Rule: `comp.08` (confirmed: it throws).
- 6. Migration build: `this.$router.push('profile')` from `/login` reached `/profile` with no warning in Vue Router 4.6.5. The rule
  `router.10` said it warns; corrected: it resolves against the current path, so it only works from a page one level deep.
- 7. Vue 2's `$mount('#app')` replaces the placeholder `<div id="app">` with the layout's root, itself `<div id="app">`
  (`layout/index.vue`), and `_global.scss` styles `#app` (flex column, `min-height: 100vh`). Vue 3's `mount` renders inside the
  container: two nested `#app` elements under the same rules. The port mounts into a detached element and puts the rendered root
  in place of the placeholder (`port/src/main.js`). New rule `app.09`.
- 8. `core/assert` imports Node's `util` (the `util` npm package in the browser). webpack 4 shimmed `process`; Vite does not, and
  `util` reads `process.env`. The port defines `process.env` as `{}` in `vite.config.js`; the smoke load of the built port shows no
  console error. `services/util.js` imports `lodash/forEach`, which the original never listed (it came with Vue CLI); the port
  lists `lodash`. New rules `build.08`, `build.09`.
- 9. `UiInputText` and `UiCheckbox` spread `$listeners` on the inner `<input>` while class, style and other attributes
  (`someHelloProp`) stay on the root. In Vue 3 both are in `$attrs`: `inheritAttrs: false`, attributes (`on*` filtered out) on the
  root, listeners on the input. `UiBaseIcon` only forwarded its listeners to its own root, so it needs nothing. Rules `comp.04`,
  `comp.05` (confirmed by the port; no compare run yet).
- 10. `<router-link exact>`: Vue Router 4 has no `exact`. A link to `/` is active (class `is-active`, `aria-current="page"`) only on
  `/`, because a link is active when its own route record is matched, not by path prefix. Removed `exact` in the header and the
  dropdown. Rule `router.04`. The checks see `aria-current`, not the class list (element tree of the original, `home` state).
- 11. `<script setup>` cannot name a variable `$currentUser` for the template the way the global mixin did; the templates read
  `currentUser` from a composable (`useCurrentUser`). A template change of a name only; the DOM is the same. Rule `app.07`.
- 12. The global mixins `jumpTo` and `formatDateTime`, the event bus, the `debounce` directive and seven components (uploads,
  sliders, sortable heading, textarea, image loader, two loaders, the numbered pager) are used by no page. The helpers are kept as
  `globalProperties`; the bus is dropped (`pre-port.06`, `app.04`); the unused components are not ported (listed under "Not covered").
- 13. Two starts of `gate.sh` stopped before any capture of the port, so no number came from them: `CHROME_BIN` with a space in
  its path (`$(${CHROME_BIN} --version)` in `gate.sh` splits it, exit 127), then a symlink to Chrome's binary (Chrome cannot find
  its framework through a symlink). A two-line wrapper script that `exec`s the real path works. Local tooling only; not a rule.
- 14. **First complete local run** (macOS, Chrome 159, both sides built and captured in one `gate.sh` run, kept in
  `results/first-local-run.*`): **38 of 42**. Failing: `news-limit-20` (structure only, both viewports) and `menu-news` (structure
  and pixels, both viewports). Measured before any change:
  - `news-limit-20`: the only finding is `"News" is current (not set) in the original and page in the port`. Same 25 items, 0 dp
    position, 0 colour difference. Vue Router 4's `isExactActive` compares route records and params only; Vue Router 3's
    `isSameRoute` also compared the query and the hash, so `/news?limit=20` was not the exact match of the `/news` link. Read in the
    source of both versions (`useLink` in vue-router 4.6.5; `router-link` in 3.5.3). Hypothesis: the port's links must use Vue
    Router 3's comparison. Change: `port/src/components/AppLink.vue` (`useLink` plus the Vue Router 3 rules for `exact`, active
    and exact-active), used in the header and the dropdown; `exact` is back on the two Home links. New rule `router.11`; `router.04`
    corrected (dropping `exact` was not enough).
  - `menu-news`: 5 extra items in the port (`home`, `news`, `login`, `hello` and the list): the dropdown stays open after its news
    link is clicked. A probe on the built port through the DevTools protocol with `element.click()` closes the menu on both sides;
    the same probe with `Date.now` frozen by hand leaves it open in the port only. Cause: Vue 3's event wrapper drops a handler when
    `e._vts <= invoker.attached`, both read from `Date.now()`, which the capture freezes; Vue 2 compares the event's real
    `timeStamp`. One hypothesis, one change: the flow's clock runs (PREREG amendment, 17 December). New rule `check.01`.
- 15. After the second run (42 of 42), the original's 15 Bebas Neue files (thin to bold, about 300 KB) were taken out of the port.
  Only the regular weight is published by Dharma Type under the SIL OFL (github.com/dharmatype/Bebas-Neue); the licence of the
  other weights in the original was not confirmed. No element of the application uses the family (`.FONT_TITLE` is never applied),
  so Chrome never fetches them on either side; Vite leaves the unresolved `url()`s in the CSS as they are. The proof was run again
  on this port (third run) and the planted defects ran on it. Not a rule: a licence check, which `pre-port` already asks for.
- 16. 18 December, after the merge: the port's axios moved from 0.19.2 (the original's range; known security advisories) to
  1.22.0. Checked before the change that nothing in the port depends on 0.19: `axios.create({ baseURL })`, a request interceptor that
  may return a promise, `error.response.data`, `response.headers['x-total-count']` (1.x lowercases header names too), flat `params`
  on the news list (1.x serialises nested params differently; the posts list builds its query with `qs`, not axios). The original
  keeps its pinned 0.19.2. Full local proof re-run on this port. Rule `build.10`.

## Turned into rules

<!-- The rule ids (as in mappings/ or checklists/) that these entries became, one per line: `routing.03: from entry 2`. -->

- pre-port.01: from entry 1
- pre-port.05: from entry 2
- pre-port.06: from entries 2 and 12
- app.01: from entries 3 and 4 (GLOBAL_MOUNT)
- app.03: from entry 4 (GLOBAL_PROTOTYPE)
- app.04: from entry 12
- app.07: from entry 11
- app.09: from entry 7
- comp.01: from entry 4 (COMPONENT_V_MODEL)
- comp.02: from entry 4 (COMPONENT_V_MODEL)
- comp.04: from entries 4 (INSTANCE_LISTENERS) and 9
- comp.05: from entry 9
- comp.08: from entry 5
- comp.11: from entry 4 (INSTANCE_EVENT_HOOKS)
- comp.12: from entry 4 (OPTIONS_BEFORE_DESTROY)
- comp.16: from entry 4 (ATTR_FALSE_VALUE)
- router.04: from entries 10 and 14
- router.08: from entry 4 (the router warning)
- router.10: from entry 6
- router.11: from entry 14
- build.08: from entry 8
- build.09: from entry 8
- check.01: from entry 14
- check.02: from entry 14
- check.03: from entry 4
- build.10: from entry 16

## Not turned into rules

- Entry 13: local tooling (a space in `CHROME_BIN`, a symlinked Chrome), not a migration.
- Entry 15: a licence check of this application's font files; `pre-port` already asks for licences.
- The application's thin demo pages and its unused components (entry 12) are this code base's shape, not a Vue 2 pattern.
