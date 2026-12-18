# Proof

The first application, the Notes application of *Backbone.js Testing* (Backbone 1.1.2, REST variant), pre-registered in
[PREREG.md](PREREG.md), ported to React 19 in [examples/notes/port](../examples/notes/port/).

Status: experimental until the report is reproduced in this project's CI (the proof ledger decides).

## Result

Local run, macOS, Chrome 159, 19 December 2026: [results/local-run.proof-report.v0.json](results/local-run.proof-report.v0.json)
([summary](results/local-run.txt)). **50 of 50** results pass (25 states, phone 384 x 762 and desktop 1280 x 900): structure, replica
at 0 px and the console check. Noise floor of the original against itself: 0 px in all 50.

Before that (kept as it was, [PORT-LOG.md](PORT-LOG.md)): the first complete run passed **0 of 25** at desktop (the page did not
load: Showdown and the bundler, entry 2), the second 22 of 25 (the brand link did not return to the list, entry 3).

Raw outputs of those two runs: [results/first-local-run-desktop.txt](results/first-local-run-desktop.txt),
[results/second-local-run-desktop.txt](results/second-local-run-desktop.txt).

Hosted preview on this branch ([web-proof.yml run 50381340218](https://github.com/farisbasha/rewrite-anything/actions/runs/50381340218),
GitHub-hosted ubuntu, Chrome of the image, both viewports, 19 December 2026): **50 of 50**. A run on a branch never writes the ledger.

The hosted proof on `main` decides; planted defects: [DEFECTS.md](DEFECTS.md).

## Known issue: Showdown 0.3.1

`npm audit` on the port (19 December 2026) lists three advisories (also the reason for Dependabot's #708, closed: no patched release) for `showdown` (a ReDoS in link parsing, GHSA-rmmh-p597-ppvv, and two
cross-site scripting reports), with "No fix available" for this major line. The port keeps 0.3.1 because the proof compares the HTML
it writes (`view.04`); the original vendors the same file. A real migration should move to a maintained Markdown library and a
sanitiser as a separate, checked step: its HTML differs, so that step is a known difference, not this proof.

## Not covered

- Hover and focus styles, scrolling, the `confirm` answered with Cancel (the capture accepts every dialog), the browser's back button
  and history entries, `console.log` output, the document title, the Bootstrap collapse script.
- Markup in note titles: the original inserts titles as HTML (`<%= %>`), the port as text. Plain data does not show it.
- Request bodies and their key order: only what the API stores and answers is seen, through later states.
- The address bar: the port writes the original's addresses (`#note/<id>/view`, `#`), checked by hand in `page.json`, not by the judge.
- Concurrency, the real Express and MongoDB server, the LocalStorage variant of the application, other browsers, dark mode.
