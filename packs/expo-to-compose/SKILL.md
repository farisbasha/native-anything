---
name: rewrite-anything-expo-to-compose
description: Port a React Native / Expo app to Jetpack Compose one screen at a time, proving each screen matches the original on a real Android device with `rwa parity` (pixel ink-match + uiautomator element frames in dp). Use when asked to rewrite, migrate or port an RN/Expo app (or some of its screens) to native Android / Jetpack Compose, or to check a Compose screen against an RN screen.
---

# rewrite-anything pack: React Native to Jetpack Compose, one verified screen at a time

You port screens. The `rwa` CLI (rewrite-anything; `nativeany` also works) checks them. A screen is done only when
`rwa parity <screen>` prints **PASS**. Never mark a screen done on your own judgement,
and never edit thresholds, masks or flats to make a screen pass.

Requirements: Node 20+, `adb`, one Android device with USB debugging (or an emulator), a JDK 17 and
the Android SDK for the builds (they can run on another machine: see step 2). Run
`npx rewrite-anything doctor --platform android` first and fix every FAIL line.

## Guardrails

- **Do not change the React Native app.** It is the reference. Read it; never edit it. The one
  build-time change this pack makes is outside the app source: a Gradle init script that sets
  `debuggable = true` on the Release build type, so `adb shell run-as` can seed the same fixture
  into both apps (`checklists/fixtures.md`). The JS bundle and Hermes bytecode stay the Release ones.
- **Keep a mapping file** (`MAPPING.md` next to the native app, template in
  `mappings/mapping-file-template.md`): every RN file -> Kotlin file, every layout rule used, every
  calibrated offset with the parity run that justified it.
- **Same data on both sides.** Dynamic routes (`/item/[id]`) need a seed hook that writes the same
  fixture into both apps. Never compare a seeded screen with an empty one.
- **Honest results.** If a screen cannot reach the threshold, leave it as `close` and write down
  why. Do not crop, mask or re-shoot to hide a difference. Masks are only for content that is
  different by nature (clock, live date) and must be listed in the config with a reason.
- **The device is shared.** `rwa parity` changes night mode, font scale and status-bar demo mode
  on the device and puts them back with `rwa shutdown`. Never touch apps that are not part of the
  port, and never leave the device in a changed state.
- **Real Compose.** Port to idiomatic Compose (state hoisting, `NavHost`, immutable models). Host a
  platform view (the `SwitchCompat` in `snippets/RNSwitch.kt`) only where Material 3 draws a
  different control than the RN one, and note each use.

## Method

1. **Inventory.** `npx rewrite-anything inventory <rn-app> --init`. Read `.nativeany/inventory.md`:
   routes, deep-link scheme, native modules, suggested port order. `--init` writes a starter
   config; set `"platform": "android"`, the Android package names and the APK paths.
2. **Build the original once.** A Release APK, bundle embedded, no Metro, no dev client:
   `npx expo prebuild -p android`, then `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a`.
   `rwa capture --build` runs that, or your `original.build` command. Gradle builds are heavy: build
   on a Linux box if your laptop is small, and copy the APK back. Never `expo run:android`.
3. **Scaffold the Compose app** next to the RN app: a one-module Gradle project, the theme
   tokens first (same names and hex values as the RN constants), then the route hook from
   `snippets/NativeAnyRoute.kt` so `--es NativeAnyRoute <route>` opens any screen, and `snippets/build.sh`.
   Copy the three layout helpers before the first screen: `snippets/RNLayout.kt` (`RNView`: Yoga's float layout and
   pixel snapping), `snippets/RNText.kt` (RN's own text path) and, if the app has text fields,
   `snippets/RNTextInput.kt`. Build every screen from them, not from `Column`, `Row`, `padding` and `Text`:
   Compose rounds each size on its own and drifts 1 to 3 px against RN (`mappings/layout-rules.md`).
4. **Capture references.** `rwa capture` opens every route in the original app with its deep link and
   saves a screenshot plus the uiautomator element list (cached per day: dates on screen change at midnight).
5. **Port one screen** in inventory order. Read the RN screen and every component it renders.
   Translate layout with `mappings/layout-rules.md`: RN `View` -> `RNView(row, gap, pad, margin, align, justify, flex,
   width, height, shape, background)`, RN `<Text>` -> `RNText`, `StyleSheet` numbers stay in dp unchanged. Do not add
   per-screen nudges (`+0.4.dp`, scaled density): if a gap remains, the helper or a rule is missing. Port the data logic too (formatters,
   derived values), not just the look.
6. **Parity loop.** `rwa parity <screen>`. It builds, installs, captures and diffs.
   - Read the reasons and the cluster lines: each cluster says where (dp) and by how much the
     native content is off (`dx`, `dy`), or that no shift helps (wrong glyph, colour, size).
   - Fix the cause in the Compose code, rerun. One cause per iteration.
   - `CANDIDATE` = pixels pass, frames not read yet. `PASS` needs both. `MISS` rows mean a label
     is missing or different: mirror RN's label (`mappings/layout-rules.md`, Accessibility).
   - Stop after about 20 iterations on one screen; mark it `close`, record what is left.
7. **Next screen.** Repeat 5-6. Shared components fixed on one screen improve the others; rerun
   earlier screens before you finish (`rwa parity --all`).
8. **Report.** `rwa report` writes the HTML parity board and `parity.gif`. `rwa report convert` writes the
   parity report (schema v0). Share both. Run `rwa shutdown` to restore the device.

## Reading parity output

```
FAIL today #4  ink 97.2%  content 99.3%  raw 99.8%  largest cluster 121 px²
  - ink match 97.19% < 98.5%
  cluster 121 px² at [150,87 6x9] pt: native is off by dx=-2.33 dy=0.00 pt (aligning fixes 29%)
```

On Android the `pt` in these lines are dp: `scale` is `wm density / 160` (2.8125 px per dp on a 450 dpi screen).

- **ink** (the score that counts): mismatched pixels / pixels that are not a flat surface colour.
  **raw** is shown only for reference; a white background inflates it.
- **cluster**: a solid blob of diff pixels; one over 150 px² fails even at high ink.
- **dx / dy**: move the native element by the opposite amount (1 px = 1 / scale dp).
- Frame rows: `ok` within 2 dp, `box` = RN reports the stretched box and Compose the text box
  (fine), `OFF` = misplaced, `MISS` = no native element with that label.

More detail: `checklists/parity-loop.md`. Thresholds and their evidence: `checklists/thresholds.md`.

## References

- `mappings/layout-rules.md`: RN -> Compose layout and typography rules with evidence.
- `mappings/navigation-and-state.md`: expo-router / React Navigation -> Navigation Compose,
  stores -> state holders, deep links, the route hook.
- `checklists/fixtures.md`: seeding the same data into both apps with `run-as`.
- `checklists/parity-loop.md`: commands, outputs, timings, common failures.
- `checklists/thresholds.md`: what pass / close / fail mean and where the numbers come from.
- `mappings/mapping-file-template.md`: the mapping file template.
- `mappings/native-modules.md`: the modules of the sample and their Android replacements. `rwa inventory`
  lists the modules of your app; its table names SwiftUI equivalents, so use this file for the Android side.
