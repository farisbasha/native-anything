# Eighth sample: the run (NO-GO)

Run [50081006297](https://github.com/farisbasha/rewrite-anything/actions/runs/50081006297) of `expo-dev-proof.yml`, dispatched once on main
(`fb0c2d9a`, the merged port) with `judge_ref` `5975246e`, as [pre-registered](../PREREG.md). The run **counts**: [`judge.json`](judge.json) shows
the registered judge commit and flow hash (`721a3c0a`), the in-app tree source and the workflow are the judge's, every web tree lists the registered
Inter and Instrument Serif faces, and every state that was not reached shows the application answering (its screen in `failed.png`, no fatal or
JavaScript error in `failed.log`), so none is an infrastructure exclusion. The port passed the no-copying audit before the run ([AUDIT.md](../AUDIT.md)).

**Result: 0 of 15 states pass. NO-GO.**

| State | Verdict | Matched | Coverage | Worst position | Worst text size |
|---|---|---|---|---|---|
| customers | FAIL | 24/25 | 96 % | 4.6 dp | 29 % |
| menu | FAIL | 33/34 | 97 % | 4.6 dp | 6 % |
| customers-no-match | FAIL | 16/17 | 94 % | 4.6 dp | 29 % |
| customer-form-invalid | FAIL | not reached | | | |
| customer-detail | FAIL | not reached | | | |
| customer-delete-confirm | FAIL | not reached | | | |
| products | FAIL | 32/33 | 97 % | 4.6 dp | 31 % |
| products-scrolled | FAIL | 41/41 | 100 % | 7.0 dp | 14 % |
| product-form-invalid | FAIL | 52/56 | 93 % | 70.3 dp | 31 % |
| bills | FAIL | 22/23 | 96 % | 140.1 dp | 51 % |
| bill-detail | FAIL | not reached | | | |
| reports | FAIL | 20/21 | 95 % | 232.7 dp | 36 % |
| reports-scrolled | FAIL | 16/17 | 94 % | 44.3 dp | 2 % |
| settings | FAIL | 21/22 | 95 % | 4.0 dp | 34 % |
| settings-reset-confirm | FAIL | not reached | | | |

Raw output: [structural.txt](structural.txt). The full artifact (trees, screenshots, dumps) is the run's.

## What failed, read from the artifacts after the run (nothing was changed or re-run)

- **Five states not reached: a tap by name found nothing.** "Ananya Sharma" (a customer name link in the table: no candidate at all was listed, while
  the screenshot shows the list), "+ Add customer", "INV-0001" (a link in the bills table), "🗑️ Reset all data" (the settings page). The application
  was up in each. Whether each is the port (names not exposed as the web's, controls inside the sideways-scrolling table) or the capture script
  (a name with an emoji, a control below the fold) was not worked out.
- **In every reached state:** the header's "+ Bill" call to action is drawn by CSS `::before`, so the web tree lists an unnamed link and the port a link
  named "+ Bill" (`missing link ""`, `extra link "+ Bill"`); the porter predicted this (PORT-LOG, no rule 8). The page-title icon is part of the title
  text on the web ("📦 Inventory") and a separate `Text` in the port (`text differs`, `extra text "📦"`). These two alone fail every reached state.
- **product-form-invalid:** the three validation messages are missing and an extra "Cancel" is drawn: the dialog's submit button is below the fold,
  which the porter named as the main risk (PORT-LOG, "Main risk"); the form was likely not submitted.
- **Geometry:** reports and bills are off by up to 232.7 and 140.1 dp (a select and a toolbar that wrap differently: the date fields have no
  intrinsic-width rule, `form.08`); reports-scrolled misses "8 bills".

The porter's notes: [PORT-LOG.md](../../../examples/grocery-expo/PORT-LOG.md). How many states each cause decides was not worked out by re-judging.
