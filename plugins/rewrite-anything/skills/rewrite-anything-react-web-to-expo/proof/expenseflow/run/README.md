# Eleventh web-to-Expo sample (ExpenseFlow): the registered run

**Verdict: NO-GO, 6 of 14 states pass.** Run [50406888222](https://github.com/farisbasha/rewrite-anything/actions/runs/50406888222) on main
`ac867b1d`, judge `883ead2a` (as registered), flow sha256 `199a2193…`. `judge.json`: judge commit, walker equal to the judge's snippet, workflow
same as the judge's, everything outside the port and proof folders equal to the judge: all true. Every web tree lists the registered Inter faces.
All 14 states were captured on both sides (28 native trees, no `failed` file). This run is the only comparison. Full output: `structural.txt`.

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
| reports | FAIL | 37/37 | 3.2 dp | one `relation` finding: "Total Income" beside an icon-rail link instead of below it (a few dp across the row test) |
| dashboard-scrolled | FAIL | 31/32 | 1.8 dp | "₹5,549" and "of ₹0" joined into one run on the port side only; the port has two `Text` in a baseline row as the source; not yet explained (see below) |
| budget-create | FAIL | 37/38 | 112.8 dp | the dialog's select has no accessible name in the original; the port's is named by its value ("Food"), so it is an `extra` and the unnamed web select is paired with an unnamed rail link |
| payment-add | FAIL | 47/49 | 2.5 dp | the same for two selects ("Utilities", "Monthly"); a background finding (dE 39) on an unnamed control, probably from the same mispairing |
| transactions-no-match | FAIL | 17/21 | 457.5 dp | after typing into the search field the original's page is 264 dp further down than the port's (each side scrolls the field into view its own way), plus the unnamed selects of the filter row |

Causes by kind:
- **Unlabelled selects** (3 states): the web tree names a `<select>` without a label "" and the in-app walker names a `TextInput` without
  `accessibilityLabel` by its value. A port can match with `accessibilityLabel=""`; the pack has no rule. A select ported as a non-editable
  `TextInput` is also reported `disabled`.
- **Browser defaults of an unstyled button** (3 states): measured on the hosted Chromium with no author CSS, a bare `<button>` computes
  `2px outset rgb(0, 0, 0)`, background `#efefef`, padding `1px 6px` (the porter used `#767676` from memory and logged it as a gap).
- **Harness** (1 state): typing scrolls the field into view on both sides, by different amounts.
- **Open** (1 state): the run joining in dashboard-scrolled. Position findings elsewhere stay at 1.1 to 3.2 dp: layout from the CSS box model held.
