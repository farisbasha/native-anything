---
when: phase=prove|fix, mode=app
level: should
check: review
evidence: examples/streakly-swiftui/parity/parity-report.v0.json
---
# The parity loop

```
rwa parity <screen>        # build, install, capture, diff (frames when pixels pass)
rwa parity <screen> --frames   # always read element frames (about 30 s)
rwa parity --all           # every screen, one build
rwa capture --refresh      # recapture the original screens
rwa report                 # HTML board + parity.gif
rwa shutdown               # shut the simulator down when you stop
```

Every run is kept in `.rewrite-anything/runs/<screen>/<n>/`: `original.png`, `native.png`, `diff.png`
(red = counted, yellow = anti-aliasing, not counted), `result.json`, and `frames.txt` when frames
were read. Look at the diff image when the numbers are not enough.

## Timings (8 GB M-series Mac, iOS 26.4 simulator)

| Step | Time |
|---|---|
| swiftc build of a 1,200-line SwiftUI app | 8-13 s |
| install + launch + stable capture | 4-8 s |
| pixel diff | under 1 s |
| `maestro hierarchy` (element frames) | about 20-35 s |
| original reference (capture + hierarchy, cached per day) | 25-45 s |

## Common failures and fixes

| id | Symptom | Likely cause |
|---|---|---|
| failures.01 | Whole screen red, ink near 0 | The reference is a splash or a different screen. `rwa capture --refresh <screen>`. |
| failures.02 | Text block red with `dx` of a few pt | Different line wrapping: use `RNText`. |
| failures.03 | Glyph red, `dy` 1-2 pt | RN `lineHeight` placement: `RNText(..., lineHeight:)`. |
| failures.04 | Every emoji outlined, `dx 0.33` | RN emoji placement: `.rnEmojiOffset()` (check per size). |
| failures.05 | Ring around dots in a dimmed card | Group opacity: `.compositingGroup()`. |
| failures.06 | `MISS` on a card | RN Pressable joins child texts into one label: mirror it. |
| failures.07 | `OFF d=36` on a text field | Use `RNTextInput` so the padded box is the field. |
| failures.08 | Toggle off by `dx 2 dy 3.33` | Use `RNSwitch`. |
| failures.09 | "screen did not settle" | Looping animation on screen: mask it, or turn it off under a launch argument in both apps. |
