# Web to Expo: text runs, text nodes, colours under a blur, the web window (judge change, 17 Dec 2026)

The seventh sample's run (Taskify, run [50015560229](https://github.com/farisbasha/rewrite-anything/actions/runs/50015560229), NO-GO 3 of 14)
showed two faults in the check itself. This change fixes them, reverts one of the three comparisons the seventh registration compared less,
and adds the device window the hosted run needs. The unit tests were committed before any fix and before any recording was judged again; the CI
run of the old judge with only the new tests ([#403](https://github.com/farisbasha/rewrite-anything/pull/403), run
[50037927423](https://github.com/farisbasha/rewrite-anything/actions/runs/50037927423)) fails exactly those tests.

## What changed

1. **Text runs joined on the text frame of both sides** (`coalesce`, compare.ts). Texts of one row are joined into one run when they touch. The
   gap was measured on each item's element box, which on the web holds the padding of a badge and on the port does not: two badges 6 dp apart on
   the web are 26 dp apart as text, and were joined on the web side only ("HighTo Do"). The row and the line height are now read from the line
   boxes, the gap from the text frame of the run so far (line boxes in lines mode, the drawn ink otherwise); the element box only when an item has
   neither. Tests: `test/structural-run-frames.test.ts` (padded badges, touching parts, three parts, a port that joins them, a missing badge, the
   ink path, no frame).
2. **Text nodes as drawn** (web driver, page-script.ts). An element's own text joined its text nodes with a space; React writes `#{tag}` as two
   text nodes and the browser draws "#security", not "# security". Adjacent text nodes now join as they are, a comment between them draws nothing,
   an element between them keeps the space it had. Test: `test/web-text-nodes.test.ts` (Chrome). Texts are matched without spaces, so this
   changes the strings in reports, not a verdict: no recording changes, and recorded trees keep the space they were captured with.
3. **Colours under a blurring backdrop are compared again.** The seventh registration had stopped comparing screenshot colours under a
   `backdrop-filter` (`underBackdrop`). The rule for a comparison that compares less is that the original must vary there. It does not: the
   original captured twice gave dE 0.00 on all 258 colours sampled under its dialogs ([expo-blur-noise.md](expo-blur-noise.md)). A port that draws
   them differently is a difference a person sees, so the skip is reverted. Test: `test/look.test.ts`.
4. **The web window of the hosted emulator** (`--device android-emulator-34`, 384 x 808 dp; `web.device` in a sample's `ci.json`; the run writes
   the emulator's insets to `native-a/device-insets.txt`). The web was captured at the A22 phone's 762 dp while the emulator's app area is 807.8 dp
   (856.2 dp less a 24.2 dp status bar and a 24.2 dp gesture inset, read from the seventh sample's in-app dump). A faithful port centres a dialog
   23 dp lower and anchors a bottom link 46 dp lower than the web capture. Samples registered before keep the A22 window; nothing is re-judged with
   it here (it needs a new web capture). Test: `test/expo-dev-proof.test.ts`.

## Every recorded sample, judged again

`node scripts/rejudge-expo.mjs` with the judge of the seventh run (`9967f632`), main before this change (`029f1b30`), and this change, on the fb box.
Inputs: the committed recordings; the full artifacts with screenshots of the sixth sample's run on main (49992556251), the fifth sample's hosted
run (49964506264) and the seventh sample's run (50015560229); sample 1's screenshots from the gate's evidence folder (one capture per side, so
without noise runs).

| Recordings | Text frames | Before (9967f632 and 029f1b30) | After | |
|---|---|---|---|---|
| Committed trees, all samples (9 sets, 49 states) | lines where both sides have them, else no ink (the committed trees have no screenshots) | [before-committed.md](expo-run-frames/before-committed.md) | [after-committed.md](expo-run-frames/after-committed.md): identical, row for row | no change |
| Sample 1 (shiyi), screenshots, no noise run | ink | 5/5 PASS | 5/5 PASS, same numbers | no change |
| Sample 5 hosted (gymlog, 49964506264), screenshots | lines | 5/5 PASS | 5/5 PASS, same numbers | no change |
| Sample 6 (guarita-log, 49992556251), screenshots | lines | 3/3 PASS | 3/3 PASS, same numbers | no change |
| Sample 7 (Taskify, 50015560229), screenshots | lines | 3/14 PASS | 4/14 PASS | see below |

Samples 2 and 3 exist only as committed trees without ink, so the ink path of change 1 is exercised by sample 1 alone. The "before" and "after"
tables of the committed trees are byte-identical; main before the change (`029f1b30`) gave the same tables as the judge of the run. Every table is in [expo-run-frames/](expo-run-frames).

### Seventh sample, state by state

Before = the judge of the run; "1" = change 1 alone (blur skip kept); "1-4" = this change. Verdict, matched/reference items, worst position.
**This is information. The seventh sample's verdict stays NO-GO as recorded: its run counts under the judge it registered.**

| State | Before | 1 | 1-4 | Findings after |
|---|---|---|---|---|
| analytics | PASS 25/25, 3.5 dp | PASS 25/25, 3.5 dp | PASS 25/25, 3.5 dp | - |
| dashboard | PASS 25/25, 1.5 dp | PASS 25/25, 1.5 dp | PASS 25/25, 1.5 dp | - |
| dashboard-scrolled | FAIL 21/23, 2.3 dp | PASS 26/26, 2.3 dp | PASS 26/26, 2.3 dp | - |
| menu | FAIL 38/40, 1.5 dp | FAIL 38/40, 1.5 dp | FAIL 38/40, 1.5 dp | missing 2, state 1 |
| project-created | FAIL 40/41, 3.7 dp | FAIL 43/43, 3.7 dp | FAIL 43/43, 3.7 dp | text 1 |
| project-detail | FAIL 30/32, 232.4 dp | FAIL 34/35, 232.4 dp | FAIL 34/35, 232.4 dp | missing 1, extra 2, position 2, relation 1 |
| project-form-invalid | FAIL 61/63, 24.2 dp | FAIL 68/68, 24.2 dp | FAIL 68/68, 24.2 dp | position 44, order 3, background 1, text 1, relation 12 |
| projects | FAIL 37/39, 3.6 dp | FAIL 43/43, 3.6 dp | FAIL 43/43, 3.6 dp | text 1 |
| projects-no-match | FAIL 18/18, 3.6 dp | FAIL 18/18, 3.6 dp | FAIL 18/18, 3.6 dp | text 1 |
| reset-confirm | FAIL 30/30, 24.1 dp | FAIL 30/30, 24.1 dp | FAIL 30/30, 24.1 dp | position 12, order 2, background 1, relation 4 |
| settings | PASS 24/24, 2.3 dp | PASS 24/24, 2.3 dp | PASS 24/24, 2.3 dp | - |
| task-form-invalid | FAIL 53/56, 232.7 dp | FAIL 61/61, 232.7 dp | FAIL 61/61, 232.7 dp | extra 1, position 85, order 11, background 1, relation 17 |
| tasks | FAIL 33/35, 232.7 dp | FAIL 40/40, 232.7 dp | FAIL 40/40, 232.7 dp | extra 1, position 51, relation 3 |
| tasks-scrolled | FAIL 32/36, 24.7 dp | FAIL 43/44, 24.9 dp | FAIL 43/44, 24.9 dp | missing 1, extra 3, position 61, relation 2 |
What is left, read from the trees:
- **The web window** (change 4, not applied to this recording): reset-confirm and the two form dialogs are 23 to 24 dp low (`position`, `order`,
  `relation`), and the sidebar's bottom Settings link with its icon is past the compared height (menu, `missing 2`). The port centres and
  anchors them with flex; the web was drawn 46 dp shorter. The covered "Reset" button sampled from the dialog's pixels (dE 109) is the same 23 dp.
- **Select widths** (a port fault): the four filter selects are 4 dp narrower each, so one more fits on the first line and everything after it
  moves (tasks, task-form-invalid, project-detail, tasks-scrolled: up to 232.7 dp, the missing "Filter by priority" and the extra "Critical").
- **The active nav link** (a port fault): `selected` in the port for the web's `aria-current="page"` (menu, `state 1`).
- **"Completed 1" at the right edge** (a gap in the check, not changed here): the last status tab reaches past the 384 dp edge; its count "1"
  is centred 0.8 dp inside on the web and 4 dp outside in the port (each tab is a little wider), so the tab reads "Completed" in the port
  (projects, projects-no-match, project-created, project-form-invalid, `text 1`). A shift inside the 8 dp tolerance moves an item across the
  edge; the bottom edge skips items that reach past it, the side edges do not. Reported, not fixed: it needs its own evidence and tests.
- **Colour behind a dialog** (the port): "Create new" behind the project and task form dialogs is #2f2294 in the port, #443a94 in the original
  (dE 18): the port has no backdrop blur.

## Two comparisons that the seventh registration changed and that stay

The test applied: does the comparison stop reporting something a person can see or a screen reader says?
- **Corners as drawn** (`min(radius, half the shorter side)`). Chrome draws a 60 x 24 box with `border-radius` 12, 9999, 33554400 and
  `calc(infinity * 1px)` with 0 differing bytes, and 10 with 392 ([expo-blur-noise.md](expo-blur-noise.md), "Corners"). Every radius above half
  the shorter side is the same picture, so comparing the drawn value loses nothing a person sees; a smaller corner is still compared to 2 dp.
- **A pressed toggle is selected or checked.** React Native's `accessibilityState` has no `pressed`: its keys are `disabled`, `selected`,
  `checked`, `busy` and `expanded` ([React Native: accessibilityState](https://reactnative.dev/docs/accessibility#accessibilitystate)).
  Before, `aria-pressed` was not compared at all and a port that said it with `selected` was reported; now a pressed original requires one of the
  two and an unpressed one neither. That compares more, not less.

Neither meets the literal test "the original varies there"; both are kept because they report every difference a person can see or hear.

## Self-test

`rwa selftest --compare docs/trust/selftest.json` on main before the change (`029f1b30`) and with it: identical output, line for line (planted defects caught 82/115, false alarms 4/15 benign probes and 0/5 clean pairs, comparator a11y 30/30, flow 5/5, web-pixel 30/30). The self-test's screens are web-to-web and ink-mode pairs; it does not exercise the line-box path.
