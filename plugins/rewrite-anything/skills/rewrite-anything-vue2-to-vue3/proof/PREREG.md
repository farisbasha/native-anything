# Pre-registration: vue2-to-vue3

Written 17 December 2026, **before any line of the port exists**. The original was built and captured (twice, at both viewports)
to choose the states and to check that each one is reached; nothing was ported.

Why this pair: Vue 2 reached end of life on 31 December 2023 and still runs a large share of Vue front ends. Vue 3 keeps the
template language, so a port looks easy, but many instance and component APIs changed or were removed: `new Vue`, global
`Vue.use`/`Vue.mixin`/`Vue.prototype`, `v-model` on components (`value`/`input` and the `model` option), `.sync`, `$listeners`,
`$slots` as arrays of VNodes, `$on`/`$once`/`hook:` events, `beforeDestroy`, filters, transition class names, Vue Router 3's
`new Router` and `path: '*'`, Vuex (Pinia is the recommended store), and the Vue CLI 4 / webpack 4 / node-sass toolchain.

## Application

- Repository: https://github.com/zmts/beauty-vuejs-boilerplate
- Commit: a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49
- Licence: MIT, `LICENSE` at that commit (copyright 2017-present, Oleksandr Zmiievets)
- What it is and who uses it: "Real World Vue.js Boilerplate", a Vue 2.6 base application (about 870 stars, used as a starting
  point): Vue CLI 4, Vuex 3 with namespaced modules, Vue Router 3 in history mode with a chain of `beforeEach` guards, an axios
  layer with access and refresh tokens, global and local mixins, and a set of base components. Its pages are demo pages (a home page
  that shows the components, a news list, sign-in, a guarded profile, a 404), so it is a real code base with thin screens: it is
  chosen for the Vue 2 APIs it uses, which are the ones a migration has to change.
- Size: 85 `.vue` and `.js` files, about 4,060 lines plus 260 lines of SCSS; 5 routes (one with a child route), 21 states compared.
- Candidates you looked at and why you did not use them:
  - gothinkster/vue-realworld-example-app (MIT, Vue 2.7 at `116b9194`): a real application with forms, global filters and
    `Vue.set`, but no `$listeners`, `.sync`, mixins or event bus, and the very next upstream commit is that project's own Vue 3 + Pinia
    port, the answer to this exercise in the same history. Kept as the second-application candidate; a port of it must be written
    without opening any commit after the pin.
  - vuejs/vue-hackernews-2.0 (MIT): filters, a global mixin and `Vue.set`, but no form, server rendering with webpack 3, and the
    data comes from Firebase.
  - PanJiaChen/vue-element-admin and its smaller template (MIT): the most used Vue 2 code base, but built on Element UI, which has no
    Vue 3 version; the port would change the UI library, not only the framework.
  - laravel/telescope and laravel/horizon (MIT): moved to Vue 3 upstream; no Vuex, no forms.
  - devjin0617/vue2-admin-lte (MIT, jQuery plugins under Vue), what-crud/vue-crud (MIT, Vuetify), jeneser/douban and
    SimonZhangITer/VueDemo_Sell_Eleme (third-party brands and photographs in every screen). None was built or ported.

| Vue 2 API | Where in the original |
|---|---|
| `new Vue({ router, store, render: h => h(App) }).$mount`, `Vue.config.productionTip` | `src/main.js` |
| `Vue.use` plugin that sets `Vue.prototype.$bus = new Vue()` (an event bus) | `src/plugins/globalEventBus.js` (installed, never emitted on) |
| `Vue.mixin` global mixins (`$currentUser` computed, `jumpTo`, date formatting); local `mixins: [...]` | `src/mixins/`, `NewsPage.vue`, `ProfilePostsPage.vue` |
| `v-model` on components through `value` + `input`, and through the `model: { prop, event }` option | `UiInputText.vue`, `UiCheckbox.vue` |
| `.sync` (`update:show`, `update:offset`) | `Home.vue` with `UiModal.vue` and `UiPaginationOffset.vue` |
| `$listeners` (`v-on="$listeners"`, `...this.$listeners`) | `UiBaseIcon.vue`, `UiInputText.vue`, `UiCheckbox.vue` |
| `$slots.x` as arrays, `$slots.default[0].tag`, a render function returning `this.$slots.default[0]`, `slot="before"` | `UiInputText.vue`, `UiBaseMenuDropdown.vue`, `UiOnClickOutside.vue`, `Home.vue` |
| `this.$once('hook:destroyed', ...)`, `beforeDestroy` | `UiOnClickOutside.vue`, `main.js` |
| `<transition>` / `<transition-group>` with `.x-enter` classes | `layout/index.vue`, `UiToastList.vue`, `UiModal.vue` |
| Vue Router 3: `new Router({ mode: 'history', linkActiveClass })`, three `beforeEach(to, from, next)` guards, `path: '*'`, `props` function, `<router-link exact>`, `router.push(...).catch` | `src/router/` |
| Vuex 3: `new Vuex.Store({ modules, strict })`, namespaced modules, `commit('toast/NEW')`, `{ root: true }`, the store imported by services and guards | `src/store/`, `src/services/auth.service.js` |
| **Not exercised** | filters (none in this code base), functional components, `Vue.set`/`$set`, `$on`/`$off` on the bus (installed only), `$scopedSlots`, `$children`; the upload, slider and sortable-heading components exist but no page uses them |

## Proof kind and setup

- Kind: web (card `harness/contrib/pack-web.md`), folder [examples/beauty-boilerplate](../examples/beauty-boilerplate/).
- The original is built with its own toolchain: its lockfile, Vue CLI 4 (webpack 4) and node-sass 4.14.1 under node 14.21.3. Node 14
  and the node-sass binding are fetched from their release pages and checked by sha256; the binding is handed to node-sass with
  `SASS_BINARY_PATH`, because install scripts are off ([build-original.sh](../examples/beauty-boilerplate/build-original.sh)).
- **One line of the checkout changes**: `API_URL` in `src/.env.js` points at the offline mock. **Two addresses of the built
  `index.html` change**, on both sides: the Google Fonts stylesheets (Roboto, Material Icons) are served from local copies
  ([offline/](../examples/beauty-boilerplate/offline/README.md)); the pager arrows are Material Icons ligatures.
- API: [mock-api/server.mjs](../examples/beauty-boilerplate/mock-api/server.mjs), an offline stand-in for supra-api-nodejs (MIT,
  the API the application was written for) with the shapes, error bodies, CORS headers and query handling read from that API's source,
  and **our own data** (invented titles and one invented user). Nothing is written; no reset is needed.
- Clock: frozen at the default, 2 March 2026; the footer shows its year. The access token's `exp` is 1 January 2031.
- Headless Chrome, phone 384 x 762 (`galaxy-a22-5g`) and desktop 1280 x 900, light, `pageChecks.console` on. No photograph, no
  third-party logo in any state.

## What will be compared

[examples/beauty-boilerplate/flow.json](../examples/beauty-boilerplate/flow.json), 21 states, 42 results. Every state starts
from a fresh page load and an empty `localStorage`.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| home | home | page load | header, demo page (buttons, icon, text field with three slots, checkbox, pager), footer |
| home-modal | home-modal | tap "show modal" | `UiModal` opened through `:show.sync` |
| home-modal-closed | home-modal-closed | open, click the modal's "close" | the child emits `update:show`; `.sync` must close it |
| home-modal-ok | home-modal-ok | open, tap "ok" | the parent's handler closes it |
| home-toast | home-toast | tap "show toast" | Vuex toast module, success toast |
| home-toast-navigate | home-toast-navigate | toast, then tap "News" | the toast list watches `$route` and empties itself |
| home-typed | home-typed | type in the text field | component `v-model` (`value`/`input`) next to `$listeners`: the heading follows the field |
| home-checkbox | home-checkbox | click the checkbox's label | component `v-model` through the `model` option (`checked`/`change`) |
| home-pager-next | home-pager-next | click the pager's next button | `update:offset`; the previous button becomes enabled |
| menu-open | menu-open | click the dropdown icon | slot checked in `mounted`, dropdown content |
| menu-outside | menu-outside | open, click the heading | outside click closes it (document listener, removed on `hook:destroyed`) |
| menu-news | menu-news | open, click its news link | navigation from the dropdown, active class in the header |
| news | news | deep link `/news` | `GET /posts`, `DataBox`, ten titles |
| news-limit-20 | news-limit-20 | deep link `/news?limit=20` | query to props (`routePropResolver`), fetch-params mixin: twenty titles |
| news-from-header | news-from-header | tap "News" in the header | `linkActiveClass`, `exact` on Home |
| login | login | deep link `/login` | the form with its prefilled values |
| login-invalid | login-invalid | wrong password typed, Enter | `@keyup.enter`; the API's 403: the error box, a red toast, `console.error` |
| login-ok | login-ok | tap "login" | `POST /auth/login`, `GET /users/current`, push to profile, the user's posts, header with profile and logout |
| profile-guard | profile-guard | deep link `/profile`, signed out | the `beforeEach` chain sends it to the sign-in page |
| logout | logout | sign in, click "logout" | `POST /auth/logout`, store reset, back to sign-in |
| not-found | not-found | deep link `/no-such-page` | the catch-all route, 404 page |

Noise measured while preparing this file (macOS, Chrome 159, frozen clock): the original against its second capture differs by
**0 px in all 42 results**; the only console error is the one the application writes itself in `login-invalid` (both captures).
Every capture was opened: each state shows what the table says (the profile shows four posts, not its "loading..." text).

## Pass criteria

- Every state at both viewports (42 results) passes structure at the default same-browser tolerances, replica at the original's own
  noise floor (0 px if it stays clean) and the console check; no waiver, no ignore rule, no hand-typed tolerance; a state that is not
  captured fails.
- The port: Vue 3.5 with `<script setup>` and the Composition API, Pinia in place of Vuex, Vue Router 4, Vite, Sass (the `sass`
  package in place of node-sass); no `@vue/compat` in the shipped port. The migration build may be used on a throwaway copy as a
  source of rules; each rule taken from it quotes its warning id in the port log.
- At least ten planted defects, written now (below), each caught or missed with a reason, plus an unchanged control copy that must
  pass.
- The proof that counts is the hosted run on `main`. The application passes with 42 of 42; otherwise it is recorded as failed.

Planted defects, fixed before the port (each goes into a fresh copy of the finished port, one at a time):

| Id | Defect | State expected to show it |
|---|---|---|
| model-event-vue2 | `UiInputText` still emits `input` instead of `update:modelValue` | home-typed |
| checkbox-model-option | `UiCheckbox` keeps the Vue 2 `model` option (ignored by Vue 3) and emits `change` | home-checkbox |
| sync-not-migrated | `Home` passes `:show` instead of `v-model:show` to the modal | home-modal-closed |
| pager-reads-prop | the pager computes its buttons from the `offset` prop instead of its own copy | home-pager-next |
| listeners-dropped | `UiBaseIcon` no longer forwards its listeners (the click handler is lost) | none on screen (the handler only logs) |
| class-on-inner | `UiBaseIcon` sets `inheritAttrs: false` and binds `$attrs` to the inner icon, so `class="ok"` moves | home |
| slot-check-vue2 | `UiBaseMenuDropdown` reads `$slots.default[0].tag` (Vue 2 shape) in `mounted` | menu-open |
| outside-listener-missing | `UiOnClickOutside` never adds its document listener | menu-outside |
| catch-all-missing | the `path: '*'` route is dropped instead of becoming `/:pathMatch(.*)*` | not-found |
| guard-lets-through | the access guard does not redirect a signed-out visitor | profile-guard |
| active-class-missing | `linkActiveClass: 'is-active'` left out of `createRouter` | news-from-header |
| toast-route-watch-dropped | the toast list no longer empties itself on a route change | home-toast-navigate |
| query-props-dropped | the news route loses its `props` function, so `?limit=20` is ignored | news-limit-20 |
| user-not-awaited | sign-in pushes to the profile before the current user is loaded | login-ok |
| logout-keeps-user | logout does not reset the user in the store | logout |
| error-text-status | the sign-in error box shows the status text instead of the API's message | login-invalid |

Rules for the port: written from this pack's files, the application's source, the Vue 3, Vue Router 4 and Pinia migration guides,
and the DOM the built original renders. No coordinate, size, colour or text value is taken from the original's captures or from a
judge's output: CSS comes from the original's SCSS. The whole port is written before anything is compared; the numbers of the first
complete local run are kept as they are. Every place where the pack was wrong or silent is logged in `PORT-LOG.md`. No change to a
comparator, a tolerance, the flow, the mock or this state list after the port starts, except as a dated amendment below.

## Not compared

Transitions and their renamed classes (CSS animations and transitions are switched off in captures, so `.slide-enter` against
`.slide-enter-from` cannot be seen), hover and focus styles, scrolling, the toast's 5-second auto-close, `console.log` output, the
document title (set by a guard, not drawn), the refresh-token path (only taken after a reload while signed in), the event bus
(installed, never used), the components no page uses (uploads, sliders, sortable headings, image loader), the window-width store
module (nothing reads it), the real supra-api-nodejs, other browsers, dark mode.

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->

### 17 December 2026: the page clock runs (`"clock": "running"` in the flow)

After the first complete local run (kept as it is: 38 of 42, see `proof/README.md`), the state `menu-news` failed on both
viewports because the menu stayed open in the port. Measured: Vue 3's DOM event wrapper skips a handler when the event's
first-seen time (`Date.now()`) is not later than the time the handler was attached (`e._vts <= invoker.attached`,
`@vue/runtime-dom`). Under the frozen clock every `Date.now()` is the same, so a click that a child's Vue listener handles first
(the router link) never reaches the parent's `@click` (the menu's `hideContent`). A probe on the built port, with `Date.now` frozen
by hand and nothing else changed, reproduces it (menu still open after the click); with the clock running the menu closes. Vue 2
compares the event's own `timeStamp`, which the capture does not freeze, so the original is not affected. A person never sees this:
it is an effect of the capture's clock, not of the port.

Change: the flow gets `"clock": "running"`, the option the driver has for applications whose behaviour depends on time passing
(docs/web-proofs.md). The clock still starts at the same moment (2 March 2026 09:00 UTC). No state, action, wait, threshold,
comparator or mock changed. The noise floor is measured again on the next run. Every result before this amendment is kept.
