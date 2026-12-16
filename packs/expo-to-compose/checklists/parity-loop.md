---
when: phase=prove|fix, mode=app
level: should
check: review
evidence: examples/streakly-compose/parity/parity-report.v0.json
---
# The parity loop

```
rwa doctor --platform android   # adb and a device
rwa parity <screen>             # build, install, capture, diff (frames when pixels pass)
rwa parity <screen> --frames    # always read element frames
rwa parity --all                # every screen, one build
rwa capture --refresh           # recapture the original screens
rwa report                      # HTML board + parity.gif
rwa shutdown                    # restore night mode, font scale, demo mode
```

Every run is kept in `.rewrite-anything/runs/<screen>/<n>/`: `original.png`, `native.png`, `diff.png`
(red = counted, yellow = anti-aliasing, not counted), `result.json`, `native-elements.json`
and `frames.txt` when frames were read. Look at the diff image when the numbers are not enough.

`rwa` prepares the device before the first capture: light or dark mode (`cmd uimode night`), font
scale 1.0, and status-bar demo mode (clock 9:41, full signal, full battery, no notification icons). The
values it found are saved in `.rewrite-anything/device-state.json`; `rwa shutdown` restores them. If a run
crashes, run `rwa shutdown` before you use the device for anything else.

## What a capture does

1. `am force-stop` both apps, then a cold start: the original through `am start -a VIEW -d <scheme>://<route> <package>`,
   the native app through `am start -n <launcher activity> --es RwaRoute <route>`.
2. `adb exec-out screencap -p` until three consecutive frames are identical and not blank
   (a black launch frame, a one-colour splash or a lock screen never count).
3. `adb exec-out uiautomator dump`: elements with a label (content description, else text), converted to dp.

## Common failures and fixes

| id | Symptom | Likely cause |
|---|---|---|
| failures.01 | Whole screen red, ink near 0 | The reference is a splash or a different screen. `rwa capture --refresh <screen>`. |
| failures.02 | "screen did not settle" | A looping animation, or the device shows its lock screen. Dismiss the lock screen; mask or switch off the animation in both apps. |
| failures.03 | `adb: no online device` | USB debugging off, RSA prompt not accepted, or the device went offline: `adb kill-server`, replug. |
| failures.04 | Seed fails with `run-as: package not debuggable` | Build the Release APK with `debuggable = true`. |
| failures.05 | uiautomator dump fails ("could not get idle state") | A running animation: wait, or stop it for the capture. |
| failures.06 | `MISS` on a card, row or field | RN exposes one element per Pressable, labelled with its child texts joined by ", ". Add `contentDescription` with the same text to the clickable (`layout-rules.md`). |
| failures.07 | `MISS` on every element of the previous page | A transparent-modal stack keeps the page below mounted: `rwa` drops it when an earlier full-screen page covers it; check the dump if it does not. |
| failures.08 | Every frame row `OFF` by 1 to 3 dp, growing down the page | Pixel snapping drift: build the screen from `RNView` (`snippets/RNLayout.kt`), not `Column` / `Row` / `padding` (`layout-rules.md`). |
| failures.09 | Frames match to the pixel but ink stays below the line, text edges red | Text drawn by `BasicText`: use `RNText` (`snippets/RNText.kt`), it sets the paint flags RN sets. |
| failures.10 | Every text is `MISS` after switching to `RNText` | Canvas-drawn text has no semantics text: `RNText` adds it; a hand-written canvas text needs `semantics { text = ... }`. |
