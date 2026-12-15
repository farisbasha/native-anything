# Proof

The parity report that backs this pack:

- Report (schema v0): [`examples/streakly-compose/parity/parity-report.v0.json`](../../../examples/streakly-compose/parity/parity-report.v0.json)
- Board (HTML): [`examples/streakly-compose/parity/index.html`](../../../examples/streakly-compose/parity/index.html)
- Both natives side by side: [`examples/streakly-both-natives/index.html`](../../../examples/streakly-both-natives/index.html)

Result (16 Dec 2026, Samsung Galaxy A22 5G, Android 13, light mode, first viewport, final run of six):

| Screen | First run ink | Final ink | Largest cluster | Elements within 2 dp | Status |
|---|---|---|---|---|---|
| Settings | 91.09% | 99.49% | 3 px² | 21 of 21 | PASS |
| New habit | 97.35% | 98.64% | 0 px² | 66 of 66 | PASS |
| Edit habit | 96.89% | 98.87% | 1 px² | 66 of 66 | PASS |
| Today (3 seeded habits) | 95.64% | 99.95% | 0 px² | 43 of 43 | PASS |
| Habit detail | 97.75% | 99.80% | 0 px² | 39 of 39 | PASS |

All five screens pass (ink match 98.5% is the line, no cluster over 150 px², frames within 2 dp). Before the layout and text
helpers (`snippets/RNLayout.kt`, `RNText.kt`, `RNTextInput.kt`) none passed: 84.96 to 97.57%. The original's noise floor is
100% ink on every screen (three captures each, original against itself).

Status: produced on one physical device and committed as is. Not reproduced in CI (no emulator in CI yet), so the pack stays
`experimental` and the `reproduced_in_ci` flag stays false.
