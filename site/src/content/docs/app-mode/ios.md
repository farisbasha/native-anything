---
title: iOS (SwiftUI)
description: React Native / Expo to SwiftUI on the iOS simulator. What runs, what PASS means and the honest limits.
sidebar:
  order: 2
---

The pack [`expo-to-swiftui`](https://github.com/farisbasha/rewrite-anything/tree/main/packs/expo-to-swiftui) teaches an agent to port one screen at a time. The CLI opens the same route in the original and in the SwiftUI app on one simulator and compares them.

## Requirements

- macOS with Xcode and an iOS simulator runtime (tested: Xcode 26.4, iOS 26.4, an 8 GB M-series Mac)
- [Maestro](https://maestro.mobile.dev) for the element hierarchy and the one-time deep-link prompt
- Node.js 20 or newer; ffmpeg is optional, for the GIF
- The original app must build for the simulator (Expo: `expo prebuild`, `pod install`)

`rwa doctor` checks all of these.

## The loop

```sh
rwa inventory ../my-expo-app --init   # routes, deep links, native modules -> SwiftUI, port order
rwa capture --build                   # Release build of the original, capture every route
# the agent ports one screen to SwiftUI
rwa parity settings                   # build, open the same route, diff, PASS / CLOSE / FAIL
rwa report                            # HTML board + parity.gif
```

## What PASS means

1. **Ink match of at least 98.5%.** Ink pixels are those that are not a flat surface colour (your background and card tokens). The status bar and home indicator are masked. Raw "% identical pixels" is not used: a white background makes a naive port score 99.3%.
2. **No solid diff cluster over 150 px squared** (a missing or moved element). One-pixel sub-point edge slivers are tolerated.
3. **Every labelled React Native element exists in the SwiftUI accessibility tree** with the same label, within 2 pt on x, y and height.

## Configuration

`rwa inventory --init` writes a starter `rewrite-anything.config.json` (`rewrite-anything.config.json` is also accepted). `seed` writes the same fixture into both apps, `flats` are your surface colour tokens (excluded from the ink score, never text colours) and `masks` hide content that differs by nature, such as a clock. Every mask is shown on the board. See [concepts](/rewrite-anything/concepts/waivers/).

## Result and limits

Streakly (MIT, Expo SDK 58, React Native 0.88): five screens ported, all PASS. Open the [board](/rewrite-anything/boards/). Light mode only, first viewport only, still frames only; reminders and time wheels not ported; two offsets are calibrated rather than derived (listed in the example's MAPPING.md and verified by the waiver audit). The simulator noise floor for this proof is not measured yet.
