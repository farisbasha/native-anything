# Proof

The parity report that backs this pack:

- Report (schema v0): [`examples/streakly-compose/parity/parity-report.v0.json`](../../../examples/streakly-compose/parity/parity-report.v0.json)
- Board (HTML): [`examples/streakly-compose/parity/index.html`](../../../examples/streakly-compose/parity/index.html)
- Both natives side by side: [`examples/streakly-both-natives/index.html`](../../../examples/streakly-both-natives/index.html)

Result (16 Dec 2026, Samsung Galaxy A22 5G, Android 13, light mode, first viewport, ten runs per screen):

| Screen | First run ink | Final ink | Elements | Status |
|---|---|---|---|---|
| Settings | 70.02% | 90.08% | 21 of 21 within 2 dp or text-box rule | FAIL |
| New habit | 82.40% | 85.81% | 66 of 66 | FAIL |
| Edit habit | 82.47% | 84.96% | 66 of 66 | FAIL |
| Today | 82.80% | 97.57% | 42 of 43 | CLOSE |
| Habit detail | 94.11% | 96.40% | 35 of 39, one missing | FAIL |

No screen passes (ink match 98.5% is the line). Element frames are nearly all matched; what is left is
1 to 3 px of vertical drift from pixel snapping (see `mappings/layout-rules.md`). The original's noise floor
is 100% ink on every screen (three captures each, original against itself): the gap is the port, not the device.

Status: produced on one physical device and committed as is. Not reproduced in CI (no emulator in CI
yet), so the pack stays `experimental`.
