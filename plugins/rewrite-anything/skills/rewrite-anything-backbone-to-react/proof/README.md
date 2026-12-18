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

The hosted proof on `main` decides; planted defects: [DEFECTS.md](DEFECTS.md).

## Not covered

- Hover and focus styles, scrolling, the `confirm` answered with Cancel (the capture accepts every dialog), the browser's back button
  and history entries, `console.log` output, the document title, the Bootstrap collapse script.
- Markup in note titles: the original inserts titles as HTML (`<%= %>`), the port as text. Plain data does not show it.
- Request bodies and their key order: only what the API stores and answers is seen, through later states.
- The address bar: the port writes the original's addresses (`#note/<id>/view`, `#`), checked by hand in `page.json`, not by the judge.
- Concurrency, the real Express and MongoDB server, the LocalStorage variant of the application, other browsers, dark mode.
