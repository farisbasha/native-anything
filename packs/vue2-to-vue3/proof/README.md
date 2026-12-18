# Proof

One application so far: the Real World Vue.js Boilerplate (Vue 2.6, Vuex 3, Vue Router 3, Vue CLI 4), pre-registered in
[PREREG.md](PREREG.md) before the port was written. The pack's status comes from the proof ledger
(`rwa ledger show vue2-to-vue3`), written only by the hosted run on `main`; nothing on this page is that run.

## First complete local run (kept as it is)

macOS, Chrome 159.0.8154.60, node 22, Vue 3.5.47, Pinia 3.0.4, Vue Router 4.6.5, Vite 6.4.6, Sass 1.109. The whole port was
written first and then compared once, as the pre-registration requires. [results/first-local-run.txt](results/first-local-run.txt)
is its summary and [results/first-local-run.proof-report.v0.json](results/first-local-run.proof-report.v0.json) its report.

| | phone 384 x 762 | desktop 1280 x 900 |
|---|---|---|
| states passing structure, replica and console | 19 of 21 | 19 of 21 |
| failing | `news-limit-20` (structure), `menu-news` (structure, pixels: 4,601 px) | `news-limit-20` (structure), `menu-news` (structure, pixels: 563 px) |
| noise floor (original against itself) | 0 px | 0 px |

**38 of 42.** Both causes were measured before any change (port log, entry 14):

- `news-limit-20`: one finding, `aria-current` on the News link. Vue Router 4 calls `/news?limit=20` the exact match of a link to
  `/news`; Vue Router 3 compared the query too. Fixed in the port (`AppLink.vue`, rule `router.11`).
- `menu-news`: the dropdown stayed open after its link was clicked, in the port only. Vue 3 drops a parent's DOM handler when
  `Date.now()` has not moved since it was attached, and the capture froze the clock; Vue 2 is not affected. Not a port bug: the flow's
  clock now runs (pre-registration amendment of 17 December, rule `check.01`).

## Final local run

The same machine and versions, after the two changes above and after the Bebas Neue font files (used by no element) were taken out
of the port (port log, entry 15). [results/local-run.txt](results/local-run.txt),
[results/local-run.proof-report.v0.json](results/local-run.proof-report.v0.json) (linked in `pack.yaml`).

| | phone 384 x 762 | desktop 1280 x 900 |
|---|---|---|
| states passing structure, replica and console | 21 of 21 | 21 of 21 |
| worst pixel difference | 0 px | 0 px |
| noise floor (original against itself, running clock) | 0 px | 0 px |

**42 of 42**, no waiver, no ignore rule, no hand-typed tolerance. An earlier run with only the first two changes also gave 42 of 42.
The report above is the run of 18 December after the port moved to axios 1.22 (port log, entry 16): again 42 of 42, 0 px.

## Hosted run on main (the ledger)

GitHub-hosted ubuntu, Chrome 158, run 50130649453, judge and port at the merge commit of #482: **42 of 42 pass**, no waiver,
attested ledger entry `vue2-to-vue3/2026-12-17-50130649453`. That run used axios 0.19.2.

After the move to axios 1.22 (#500), run 50145875333 from main (judge `57d80996`, port tree `887f4efc`, Chrome 158): **42 of 42
pass**, no waiver. Three phone states differ from the original by 2, 31 and 2 px (`home-modal-ok`, `login`, `menu-outside`); each is
exactly that state's own difference between two captures of the original on the runner, so each budget is its noise floor.

## Seeded defects

[DEFECTS.md](DEFECTS.md): **11 of 16 caught** on the hosted runner (run 50380311122, 19 December 2026; the earlier local run, no run cited, had 12 of 16: `toast-route-watch-dropped` is no longer visible since captures wait for the toast's own timeout), the unchanged control passes all four checks. In the local run ten of the twelve were behaviour (a
binding that no longer updates, `.sync` not migrated, an outside click ignored, a guard that lets through, a dropped route watch,
query props lost, a store not reset on logout); one is caught by the console check alone. The four misses are masked by the
application (a checkbox drawn by CSS from the native state, a pager whose prop is fed back, a log-only click handler, a route guard
that loads the user itself).

## Not covered

From the pre-registration: transitions and their renamed classes (captures switch CSS transitions off), hover and focus styles,
scrolling, the toast's 5-second auto-close, `console.log` output, the document title, the refresh-token path (only taken after a
reload while signed in), the event bus (installed, never used), the components no page uses (uploads, sliders, sortable headings,
image loader, textarea, two loaders, the numbered pager: not ported), the window-width store, the real supra-api-nodejs, other
browsers, dark mode. Learned while proving it:

- the Vue 2 APIs this application does not use: filters, `Vue.set`/`$set`, functional components, `$scopedSlots`, `$on`/`$off`
  (rules `removed.*` are docs only);
- the Bebas Neue font files: not in the port, used by no element; a page that applied `.FONT_TITLE` would differ;
- a checkbox, a pager or a sign-in whose bound value nothing displays (three of the four missed defects);
- the seeded defects ran at desktop size only;
- one browser build (Chrome 159 on macOS) for every local number; the hosted run measures its own.
