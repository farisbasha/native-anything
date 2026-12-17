---
when: mode=app
level: should
check: review
---
# App mode

A unit is a screen state. `rwa next` says which step you are in; the kernel (K1 to K10) and the gates decide.
When a difference is real and the port cannot remove it, run `rwa waiver propose` (K4) or `rwa block` (K9).

## Discover and plan
- app.discover.01 List screens from the router and deep links (`rwa inventory`), not from what the running app shows.
- app.discover.02 Record the storage each screen reads (SQLite, AsyncStorage, UserDefaults, an API) and quote the file that opens it.
- app.discover.03 Run `rwa doctor` (or `--platform android`) and fix every FAIL before `rwa start --check`.
- app.plan.01 One unit per route and state, `kind: screen`, `"proof": {"screens": ["<screen>"]}`.
- app.plan.03 Write dynamic routes with the seed's fixed ids, such as `/habit/h1`.

## Scaffold
- app.scaffold.01 The port opens any screen from a launch argument or deep link; copy the pack's route helper.
- app.scaffold.02 Seed both apps from one script (`seed` in the config, then `rwa seed`).
- app.scaffold.04 Capture every screen and the noise floor (`rwa capture`, `rwa prove --noise-floor --all`).

## Port, prove, fix
- app.prove.01 The score that counts is `ink`; a cluster over 150 px² fails even at a high score.
- app.prove.02 `native is off by dx=-2.33` means move the port's element by the opposite amount.
- app.prove.03 `CANDIDATE` is not done: only `PASS` (pixels and frames) counts.
- app.fix.01 Fix layout in the shared helpers (`RNText`, `RNSwitch`), never with a per-screen offset.
- app.fix.02 A calibrated offset in a shared helper is a waiver of kind `offset`, listed by `rwa waivers audit`.
- app.fix.03 A whole screen red with ink near 0 is a wrong reference: `rwa capture --refresh <screen>`.

## Sign-off
- app.signoff.01 In COVERAGE.md, name gestures, navigation and anything after the first paint.
