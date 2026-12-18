# Planted defects

**No run cited.** The table below comes from a local run (see "How it ran"), which nobody else can open. It is kept as it was;
a hosted re-run of the same defects goes in its own section (#651).

Each defect was fixed in [PREREG.md](PREREG.md) before the port was written. Each went into a fresh copy of the final port, one at
a time; the copy was built like `build-port.sh` builds the port, the states it touches were captured with the proof's own flow
steps (console recorded), then judged four ways against the original captured twice by `gate.sh`: structure, default pixel,
strict pixel at the noise floor, and the console check. "Caught" = at least one of the proof's checks fails a state. All verdicts:
[results/mutants.tsv](results/mutants.tsv). Runner: [examples/beauty-boilerplate/mutants.sh](../examples/beauty-boilerplate/mutants.sh).

A control row comes first: the port unchanged, built and judged the same way over the 15 states the defects touch. It passes all
four checks, so a "caught" below is the defect, not the build.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| model-event-vue2 | `UiInputText` emits `input` instead of `update:modelValue` | port/src/components/UiInputText.vue | heading does not follow the field on `home-typed` | caught | |
| checkbox-model-option | `UiCheckbox` emits `change` (the Vue 2 `model` option's event) instead of `update:modelValue` | port/src/components/UiCheckbox.vue | `home-checkbox` | missed | The click on the label toggles the native checkbox either way and the CSS (`input:checked + label`) draws it orange; nothing on the page reads the bound value (`checkboxState`), so the screen is the same. |
| sync-not-migrated | `Home` passes `:show` instead of `v-model:show` to the modal | port/src/pages/Home.vue | modal still open on `home-modal-closed` | caught | |
| pager-reads-prop | the pager computes both disabled states from the `offset` prop instead of its own copy | port/src/components/UiPaginationOffset.vue | `home-pager-next` | missed | The parent binds `v-model:offset`, so the prop follows the copy at once and both give the same buttons. It would show only on a page that does not bind the offset back. |
| listeners-dropped | `UiBaseIcon` no longer forwards listeners (attributes still forwarded) | port/src/components/icons/UiBaseIcon.vue | none on screen (pre-registered) | missed | The only listener, the home page's icon click, writes to `console.log`, which no check reads. As expected in the pre-registration. |
| class-on-inner | `UiBaseIcon` sets `inheritAttrs: false` and binds `$attrs` to the inner icon, so `class="ok"` moves to the svg | port/src/components/icons/UiBaseIcon.vue | checkbox tick misplaced on `home` | caught | |
| slot-check-vue2 | `UiBaseMenuDropdown` reads `$slots.default[0].tag` in `mounted` | port/src/components/UiBaseMenuDropdown.vue | `menu-open` | caught | Caught by the console check only: the `TypeError` in `mounted` is logged, the menu still works. |
| outside-listener-missing | `UiOnClickOutside` never adds its document listener | port/src/components/UiOnClickOutside.vue | menu still open on `menu-outside` | caught | |
| catch-all-missing | the catch-all route becomes `/404` | port/src/router/routes.js | empty page on `not-found` | caught | |
| guard-lets-through | the access guard lets a signed-out visitor into `/profile` | port/src/router/middlewares.js | profile page on `profile-guard` | caught | |
| active-class-missing | `linkActiveClass: 'is-active'` left out of `createRouter` | port/src/router/index.js | News not red on `news-from-header` | caught | |
| toast-route-watch-dropped | the toast list no longer empties on a route change | port/src/components/UiToastList.vue | toast still shown on `home-toast-navigate` | caught | |
| query-props-dropped | the news route's `props` function removed (`props: false`) | port/src/router/routes.js | ten titles instead of twenty on `news-limit-20` | caught | |
| user-not-awaited | sign-in pushes to the profile without awaiting the current user | port/src/pages/Login.vue | `login-ok` | missed | The first route guard repairs it: a refresh token is stored and the user id is still empty, so the guard refreshes the token and loads the user before the profile route is entered. The page ends the same. |
| logout-keeps-user | logout no longer resets the user in the store | port/src/services/auth.service.js | header still shows profile and logout on `logout` | caught | |
| error-text-status | the sign-in error box shows the status text instead of the API's message | port/src/pages/Login.vue | other text in the red box on `login-invalid` | caught | |

**12 of 16 caught.** Ten of the twelve are behaviour: they change nothing on a plain page load and show only because the flow types,
clicks, signs in or opens an address with a query. One (`slot-check-vue2`) is caught by the console check alone. The four misses
are all masked by the application itself (a visual that does not read the value, a binding that feeds the prop back, a log-only
handler, a guard that repairs the sign-in); none is a blind spot of a comparator.

How it ran: `RWA=dist/src/cli.js CHROME_BIN=<wrapper> mutants.sh <workdir> desktop-1280`, 17 December 2026, on the port as merged
in #482 (axios 0.19.2; third local run, 42 of 42). It was not re-run after the move to axios 1.22 (port log, entry 16), macOS (Apple silicon), Chrome 159.0.8154.60, node 22, desktop viewport only, reference = the original
captured twice in that run. A first pass of the runner on the second run's port was stopped after eight rows, when the font files
were taken out of the port (port log, entry 15); its eight verdicts were the same as the ones above.

## Hosted re-run (19 December 2026)

The same 16 defects and the control, run by the hosted workflow "Web seeded defects (hosted)", run 50380311122 on `main` at
`b198295b` (ubuntu runner, Chrome of the image, desktop 1280, the original captured twice in the same run, four checks:
structure, default pixel, strict pixel, console). The control passes all four checks on its 15 states.

| Id | Structure | Pixel | Strict pixel | Console | Result | Why missed |
|---|---|---|---|---|---|---|
| model-event-vue2 | fail | fail | fail | pass | caught | |
| checkbox-model-option | pass | pass | pass | pass | missed | As in the local run: the click on the label toggles the native checkbox, which the visual does not read. |
| sync-not-migrated | fail | fail | fail | pass | caught | |
| pager-reads-prop | pass | pass | pass | pass | missed | As in the local run: the parent binds `v-model:offset`, so the prop is fed back. |
| listeners-dropped | pass | pass | pass | pass | missed | As in the local run: the only listener logs and changes nothing on screen. |
| class-on-inner | fail | fail | fail | pass | caught | |
| slot-check-vue2 | pass | pass | pass | fail | caught | |
| outside-listener-missing | fail | fail | fail | pass | caught | |
| catch-all-missing | fail | fail | fail | pass | caught | |
| guard-lets-through | fail | fail | fail | pass | caught | |
| active-class-missing | fail | fail | fail | pass | caught | |
| toast-route-watch-dropped | pass | pass | pass | pass | missed | Caught in the local run, missed here. Since #683 (merged the same day) a capture waits for the page's own timeouts of up to 5 s on both sides; the toast removes itself after its duration, so on `home-toast-navigate` it is gone on both sides whether or not the route watch clears it. The flow's state can no longer show this defect. |
| query-props-dropped | fail | fail | fail | pass | caught | |
| user-not-awaited | pass | pass | pass | pass | missed | As in the local run: the first route guard repairs the sign-in. |
| logout-keeps-user | fail | fail | fail | pass | caught | |
| error-text-status | fail | fail | fail | pass | caught | |

**11 of 16 caught** on the hosted runner (the local table above: 12 of 16). No row is an error. The one change is
`toast-route-watch-dropped`, for the reason in its row.
