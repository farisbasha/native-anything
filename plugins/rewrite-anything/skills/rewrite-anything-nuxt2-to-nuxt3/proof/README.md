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

## Hosted runs

Pending: the web proof and the API proof on hosted runners, then the ledger runs from `main`.

## Planted defects

[DEFECTS.md](DEFECTS.md): 20 pre-registered (16 pages, 5 server routes, `page-offset-fixed` in both); pending their hosted runs.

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
