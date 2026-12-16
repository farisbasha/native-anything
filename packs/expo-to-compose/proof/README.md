# Proof

Verified on a hosted Android emulator, recorded in the [proof ledger](../../../docs/proof-ledger.md) (attested entry, run
[49827054399](https://github.com/farisbasha/rewrite-anything/actions/runs/49827054399)). These captures are EMULATOR
captures (GitHub-hosted runner, API 34 `google_apis` x86_64, Pixel 6 profile, light mode, first viewport, default animation
scales); the physical-device captures further down are a separate result and are not mixed with these.

- Report (schema v0): [`proof/proof-report.v0.json`](proof-report.v0.json)
- Board (HTML): [`examples/streakly-compose/proof-emulator/index.html`](../../../examples/streakly-compose/proof-emulator/index.html)
- Reproduce: `gh workflow run android-proof.yml -f config=examples/streakly-compose/rewrite-anything.config.json -f from_framework=react-native-expo -f to_framework=jetpack-compose -f flutter=false`

| Screen | Ink match | Largest cluster | Elements within 2 dp | Status |
|---|---|---|---|---|
| Settings | 99.46% | 6 px² | 21 of 21 | PASS |
| New habit | 99.96% | 0 px² | 69 of 69 | PASS |
| Edit habit | 99.93% | 0 px² | 69 of 69 | PASS |
| Today (3 seeded habits) | 99.78% | 0 px² | 43 of 43 | PASS |
| Habit detail | 99.81% | 0 px² | 72 of 72 | PASS |

What the first emulator run (3 of 5) taught, device-independent in both cases: the habit calendar's day cells are Pressables, so
RN lists each cell as an element labelled with its day (the port now does too), and the Reanimated original must not be
captured with the Android animation scales at 0 (its staggered cards then never finish drawing, so the original itself was
unstable; the emulator now keeps the default scales). No threshold changed.

## Earlier result on a physical device

The same port on a Samsung Galaxy A22 5G (Android 13):

- Report: [`examples/streakly-compose/proof/proof-report.v0.json`](../../../examples/streakly-compose/proof/proof-report.v0.json)
- Board: [`examples/streakly-compose/proof/index.html`](../../../examples/streakly-compose/proof/index.html)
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
