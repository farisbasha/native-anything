# Proof

One application so far: Nuxt Hacker News, pre-registered in [PREREG.md](PREREG.md) before the port was written. The pack's
status comes from the proof ledger (`rwa ledger show nuxt2-to-nuxt3`), written only by the hosted runs on `main`; nothing on this
page is that run.

## First complete local run (kept as it is)

macOS (Apple silicon), Chrome 159.0.8154.112 headless, node 22 for the port and node 16.20.2 for the original, both started
directly (not in Docker) against the offline mock, desktop 1280 x 900 only, the structure check only, one capture per side, no
noise pair. **0 of 21 states passed**: every state differed by 2 to 4 px (whitespace between inline tags, port log entry 6), and
`item` showed only the top-level comments (entry 7). No report file was kept from that run; these numbers are copied from its
console output.

## Later local runs (the same machine, before the hosted runs)

- Desktop, after the changes of entries 6 to 8: structure and replica 21 of 21, the check without JavaScript 3 of 3. The console
  check failed `invalid-feed` (entry 9); the change for it was not re-run locally on the desktop.
- Phone (384 x 762), after the changes of entries 9 and 11: structure 21 of 21 and replica 21 of 21 at the default budget (no
  noise pair). The console and no-JavaScript checks were not run at this size locally.

These are local runs of one machine, without the Docker rig and without the original's noise floor; they are not the proof. The
hosted runs below are.

## Hosted runs on the branch (previews, not the ledger)

GitHub-hosted ubuntu, the Docker rig, Chrome 159.0.8154.58, node 22, judge and port at the branch commit `ab68a639`:

| | result | noise floor |
|---|---|---|
| web, [run 50381008581](https://github.com/farisbasha/rewrite-anything/actions/runs/50381008581) | **42 of 42** (21 states x 2 viewports): structure, replica, console and, for `news`, `item` and `user`, without JavaScript | 0 px in all 42 |
| API, [run 50381013667](https://github.com/farisbasha/rewrite-anything/actions/runs/50381013667) | **40 of 40**, no finding | 0 of 40 |

No waiver, no ignore rule, no hand-typed tolerance. Reports: [results/branch-run.proof-report.v0.json](results/branch-run.proof-report.v0.json)
(linked in `pack.yaml`) and [examples/api-nuxt2-to-nuxt3/results/](../../../examples/api-nuxt2-to-nuxt3/results/proof-report.v0.json).

## Ledger runs on main

Both proofs dispatched from `main` at the merge commit of #724 (`15811e08`), judge and port at that commit, GitHub-hosted ubuntu,
Chrome 159.0.8154.58, node 22. Both attested in the ledger: `rwa ledger show nuxt2-to-nuxt3`.

| | result | noise floor | ledger entry |
|---|---|---|---|
| web, [run 50412098524](https://github.com/farisbasha/rewrite-anything/actions/runs/50412098524) | **42 of 42** (structure, replica, console, without JavaScript) | 0 px in all 42 | `nuxt2-to-nuxt3/2026-12-19-50412098524` |
| API, [run 50412103013](https://github.com/farisbasha/rewrite-anything/actions/runs/50412103013) | **40 of 40**, no finding | 0 of 40 | `nuxt2-to-nuxt3/2026-12-18-50412103013` |

No waiver, no ignore rule, no hand-typed tolerance. Reports: [results/ledger-50412098524.proof-report.v0.json](results/ledger-50412098524.proof-report.v0.json)
(linked in `pack.yaml`) and [examples/api-nuxt2-to-nuxt3/results/proof-report.v0.json](../../../examples/api-nuxt2-to-nuxt3/results/proof-report.v0.json).

## Dependencies

The port's lockfile overrides `tar`, `minimatch`, `glob`, `readdir-glob` and `css-what` to patched versions (port log, entry 14).
The advisories on Nuxt 3.21.11 itself (`nuxt`, `@nuxt/nitro-server`, `@nuxt/schema`, `@nuxt/vite-builder`; Dependabot #732 and
#734, closed) are fixed only in Nuxt 4, the next target rather than a patch. Each one, with why the port is not exposed or only
as far as stated, is in the port log, entry 16.

## Planted defects

[DEFECTS.md](DEFECTS.md): **18 of 20 caught** on hosted runners (14 of 16 page defects, 5 of 5 server-route defects,
`page-offset-fixed` in both runs); the unchanged controls pass. The two misses are the two the pre-registration expected:
an awaited client navigation (the settled page is the same) and a dropped `titleTemplate` (the head is not compared).

## Not covered

- From the pre-registration: the document head (title, meta, canonical link), the PWA (manifest, icons, service worker), the
  progress bar, transitions, hover styles, scrolling, the `?refresh` query and the 30-second refetch, the "User not found." branch
  and the pages of an unknown item or user (the original never answers), the pages' HTTP status codes and headers, HTTP/2 push,
  the SPA build, the real Hacker News API, other browsers, dark mode.
- Weak states: `show-empty`, `news-prev` and `news-out-of-range` show the navigation and the spinner on both sides (the original
  loads no story there, PREREG amendment of 19 December). They check the address, the navigation and the counter, not a list.
- The port's PWA is a hand-written manifest and the icon links (no service worker): nothing in the proof looks at it.
- Route middleware, `asyncData`, `nuxtServerInit` and store modules in files: the original has none, so the pack's rules for them
  come from the migration guide only.
