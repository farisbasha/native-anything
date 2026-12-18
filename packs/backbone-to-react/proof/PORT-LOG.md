# Port log: backbone-to-react

Written while the port is written, not after. Each time the original surprises, the pack is silent or wrong, or a proof run finds a
difference, one entry. Card `harness/contrib/pack/3-port.md`.

## What I read

- This repository: `harness/contrib/pack.md` and its step cards, `harness/contrib/pack-web.md`, `docs/web-proofs.md`,
  `docs/web-to-web.md`, `docs/packs/WRITING-A-PACK.md`, `docs/packs/STYLE.md`, `packs/jquery-to-react/` and
  `packs/angularjs-to-react/` (closest pairs), `packs/vue2-to-vue3/proof/PREREG.md`.
- The original at `b0a43817`: every file of `notes-rest/app/js/app` and `app-rest`, `notes-rest/app/index.html`, `css/app.css`,
  `notes-rest/server.js`, the README's licence section, the headers of the vendored libraries.

## Log

- 1. While preparing the flow (before the port): the flow's `blur` action did not make the original save the edited note; `press:
  Tab` did (probe states against the mock, 19 December 2026). The flow uses Tab. Rule `events.05`.
- 2. First complete local run (macOS, Chrome 159, desktop only, 19 December 2026): **0 of 25** states, the page did not load in any
  of them: `ReferenceError: __dirname is not defined` from Showdown. Showdown 0.3.1 checks `typeof module !== 'undefind'` (a typo)
  and, when `exports` and `require` exist, reads its extension folder with `fs`; the bundler gives it both. The pack was silent
  (`view.04` said "same library and version", not how to load it). Fix: the port loads the pinned npm file with a classic
  `<script>`, as the original does (`port/scripts/copy-showdown.mjs`). New rule `view.11`.
- 3. Second run, desktop: 22 of 25 pass both comparators. `brand-to-list` showed the note, not the list, and `note-switch`,
  `note-reuse-edit` could not click a row. The brand link (`href="#"`) changed the address, but the route effect did not run: a
  hash change made by a link has no history state, so React Router's location key stays `"default"`, the same as at load, and the
  effect depended on the key only. Fix: the pathname is a dependency too. New rule `router.08`.
- 4. Same run: the port wrote `#/note/<id>/edit` and `#/` (React Router's `navigate`), the original `#note/<id>/edit` and `#`. Not
  compared by the judge (the address is recorded in `page.json` only), but `router.01` asks for the same addresses. Fix: navigation
  writes the fragment as `Backbone.history.navigate` does (`location.hash`, `location.replace` for `replace`) and React Router reads
  it. `router.01` confirmed, with the way to do it.
- 5. Dependabot (#708, 19 December 2026) proposed `showdown` 0.3.1 to 2.1.0 for the port. The three advisories it answers
  (GHSA-rmmh-p597-ppvv, GHSA-cr32-g25g-vxjj, GHSA-22g5-r2x5-97cx, all medium) list every version up to 2.1.0 as affected, and 2.1.0 is
  the newest release: no patched Showdown exists, so the bump fixes nothing and changes the HTML the proof compares (2.x adds heading
  ids and other output). `npm audit` lists no other package of the port. The port keeps 0.3.1 for the same Markdown HTML and passes
  its output through DOMPurify 3.5 before rendering, so script-bearing Markdown cannot reach the page; the original stays pinned. The
  proof is rerun on the branch to show the sanitiser leaves every compared state unchanged (result in entry 6). Rule `sync.09`.
- 6. With DOMPurify on the Markdown HTML (entry 5), the hosted proof on the branch passed **50 of 50** at both viewports, noise floor
  0 px ([web-proof.yml run 50399043686](https://github.com/farisbasha/rewrite-anything/actions/runs/50399043686), 19 December 2026):
  the sanitiser leaves every compared state unchanged (headings, lists, a quote, a link, inline code and a code block in the
  fixtures). `sync.09` confirmed.

## Turned into rules

- events.05: from entry 1
- view.11: from entry 2
- router.08: from entry 3
- router.01: from entry 4 (made concrete)
- sync.09: from entries 5 and 6

## Not turned into rules

- None yet.
