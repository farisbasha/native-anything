---
when: phase=fix, mode=app
---
# App mode: fix

## app.fix.01 Fix layout through the shared helpers
- level: must
- check: `rwa prove <screen>` reports PASS

When a text, text input or switch is off, use the layout helpers the pack ships (for example `RNText`, `RNTextInput`, `RNSwitch`) or fix the shared component.
Do: replace a `Text` that wraps differently with `RNText`.
Don't: add `.offset(x: -2)` to one screen to close a cluster.
Why: per-screen offsets break on the next device or text size.

## app.fix.02 Write every calibrated offset down
- level: must
- check: `rwa waivers audit` exits 0

A measured offset in a shared helper is a waiver of kind `offset`: it needs `justification`, `risk`, `source` and the runs before and after.
Do: cite the run where the cluster was 1,061 px² and the run where it was gone.
Don't: keep an offset nobody can trace to a run.
Why: the audit lists every offset the proof relies on.

## app.fix.03 Recapture a wrong reference instead of fitting it
- level: should
- check: review

Whole screen red with ink near 0 usually means the reference is a splash or another screen. Run `rwa capture --refresh <screen>` and prove again.

## app.fix.04 Mirror the original's accessibility labels
- level: should
- check: review

A `MISS` row means the port has no element with that label. Mirror how the original joins child texts into one label (a pressable card often does).

