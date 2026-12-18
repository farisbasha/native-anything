# Eleventh web-to-Expo sample (ExpenseFlow): the registered run

**Verdict: NO-GO, 6 of 14 states pass.** Run [50406888222](https://github.com/farisbasha/rewrite-anything/actions/runs/50406888222) on main
`ac867b1d`, judge `883ead2a` (as registered), flow sha256 `199a2193…`. `judge.json`: judge commit, walker equal to the judge's snippet, workflow
same as the judge's, everything outside the port and proof folders equal to the judge: all true. Every web tree lists the registered Inter faces.
All 14 states were captured on both sides (28 web trees, all with Inter 400; 28 native trees in native-a and native-b; no `failed` file). This run is the only comparison. Full output: `structural.txt`.

| State | Result | Matched | Worst position | What failed (the lane's reading, after the run) |
|---|---|---|---|---|
| analytics | PASS | 34/34 | 2.0 dp | |
| budgets | PASS | 31/31 | 1.1 dp | |
| dashboard | PASS | 41/41 | 1.9 dp | |
| goal-add | PASS | 46/46 | 1.9 dp | |
| goals | PASS | 36/36 | 1.9 dp | |
| recurring | PASS | 35/35 | 1.7 dp | |
| transactions | FAIL | 45/45 | 2.7 dp | only: the unstyled "Add Transaction" button's border, 2 dp `#767676` in the port, `#000000` in the original |
| categories | FAIL | 44/44 | 1.1 dp | the same button border ("Add Category"); the summary icon 24 dp in the port, 40 dp in the original |
| category-invalid | FAIL | 54/54 | 2.0 dp | as categories, and the "Category Type" select is `disabled` in the port (a `TextInput` with `editable={false}`) |
| reports | FAIL | 37/37 | 3.2 dp | one `relation` finding: "Total Income" against the eighth icon-rail link. The web item is its 40 dp element box (y 471), the port's its 16 dp line (y 480 below the inset); the link is at 458 on both sides. Positions are within the floor and the relation flips on boxes of different heights: probably the check, not decided |
| dashboard-scrolled | FAIL | 31/32 | 1.8 dp | the amount is an `<h2>`: a heading in the web tree, a plain `Text` in the port (`a11y.03` not applied). The check joins neighbouring plain texts into one run, so on the port side "₹5,549" and "of ₹0" became one text; on the web side the heading stays apart. A lost heading role is otherwise not detected (`a11y.03`), so this one was caught by accident |
| budget-create | FAIL | 37/38 | 112.8 dp | the dialog's select has no accessible name in the original; the port's is named by its value ("Food"), so it is an `extra` and the unnamed web select is paired with an unnamed rail link |
| payment-add | FAIL | 47/49 | 2.5 dp | the same for two selects ("Utilities", "Monthly"); a background finding (dE 39) on an unnamed control, probably from the same mispairing |
| transactions-no-match | FAIL | 17/21 | 457.5 dp | after typing, the search field is at y 396.5 in the original and 661.2 in the port (264.7 dp): each side scrolls the field into view its own way (the first registered use of #544); plus the unnamed selects of the filter row |

Causes by kind:
- **Unlabelled selects** (3 states): the web tree names a `<select>` without a label "" but an unlabelled date input by its value; the in-app
  walker names any `TextInput` without `accessibilityLabel` by its placeholder or value. Whether the check or the pack should settle this is not
  decided. A select ported as a non-editable `TextInput` is also reported `disabled`. The pack has no rule for porting a `<select>`.
- **Browser defaults of an unstyled button** (3 states): a bare `<button>` with no author CSS computes `2px outset rgb(0, 0, 0)`, background
  `#efefef`, padding `1px 6px` in plain headless Chromium 1254 (Chrome for Testing 158, `--dump-dom`, no driver) and through the web driver alike:
  a platform value. The porter used `#767676` from memory and logged it as a gap.
- **Harness** (1 state): typing scrolls the field into view on both sides, by different amounts.
- **Port, existing rule** (1 state): the heading role in dashboard-scrolled (`a11y.03`). **Probably the check** (1 state): the relation in reports.
- Positions elsewhere stay at 1.1 to 3.2 dp. Of the rules added before this sample, the port cites `a11y.09`; this application has no
  off-canvas menu, no top bar and no short timeouts, so `a11y.10`, `stack.10` and the timer wait were not exercised by it.
