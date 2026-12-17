---
name: rewrite-anything-expo-to-compose
description: Port a React Native / Expo app to Jetpack Compose one screen at a time, proving each screen matches the original on a real Android device with `rwa prove` (pixel ink-match + uiautomator element frames in dp). Use when asked to rewrite, migrate or port an RN/Expo app (or some of its screens) to native Android / Jetpack Compose, or to check a Compose screen against an RN screen.
---

# rewrite-anything pack: React Native to Jetpack Compose, one verified screen at a time

You port screens. The `rwa` CLI (rewrite-anything) checks them. A screen is done when
`rwa prove <screen>` prints **PASS**.

Requirements: Node 20+, `adb`, one Android device with USB debugging (or an emulator), a JDK 17 and
the Android SDK for the builds (they can run on another machine: see step 2). Run
`npx rewrite-anything doctor --platform android` first and fix every FAIL line.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the React Native app, a threshold, a mask or a flat to get a pass (K2, K4). The one build-time change is outside the app source (`pre-port.14`).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the
unit you port. Otherwise follow the method below and read the rule files in the table.

## Method

1. **Inventory.** `npx rewrite-anything inventory <rn-app> --init`. Read `.rewrite-anything/inventory.md`:
   routes, deep-link scheme, native modules, suggested port order. `--init` writes a starter
   config; set `"platform": "android"`, the Android package names and the APK paths.
2. **Build the original once.** A Release APK, bundle embedded, no Metro, no dev client:
   `npx expo prebuild -p android`, then `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a`.
   `rwa capture --build` runs that, or your `original.build` command. Gradle builds are heavy: build
   on a Linux box if your laptop is small, and copy the APK back. Never `expo run:android`.
3. **Scaffold the Compose app** next to the RN app: a one-module Gradle project, the theme
   tokens first (same names and hex values as the RN constants), then the route hook from
   `snippets/RwaRoute.kt` so `--es RwaRoute <route>` opens any screen, and `snippets/build.sh`.
   Copy the three layout helpers before the first screen: `snippets/RNLayout.kt` (`RNView`: Yoga's float layout and
   pixel snapping), `snippets/RNText.kt` (RN's own text path) and, if the app has text fields,
   `snippets/RNTextInput.kt`. Build every screen from them, not from `Column`, `Row`, `padding` and `Text`:
   Compose rounds each size on its own and drifts 1 to 3 px against RN (`mappings/layout-rules.md`).
   Pick the rules for the app's React Native version once, at the root (`layout-rules.md`, "depend on the React Native
   version"): RN 0.81 uses `LocalRNLayoutRules provides RNLayoutRules(floatDp = true, borderStroke = true)` and
   `RNTextRules(linearText = false)`; the defaults are the RN 0.88 arithmetic.
4. **Capture references.** `rwa capture` opens every route in the original app with its deep link and
   saves a screenshot plus the uiautomator element list (cached per day: dates on screen change at midnight).
5. **Port one screen** in inventory order. Read the RN screen and every component it renders.
   Translate layout with `mappings/layout-rules.md`: RN `View` -> `RNView(row, gap, pad, margin, align, justify, flex,
   width, height, shape, background)`, RN `<Text>` -> `RNText`, `StyleSheet` numbers stay in dp unchanged. Mirror RN's view tree: no wrapper `RNView` the
   original does not have (each one rounds its offset once more, text.15). Do not add
   per-screen nudges (`+0.4.dp`, scaled density): if a gap remains, the helper or a rule is missing. Port the data logic too (formatters,
   derived values), not just the look.
6. **Prove loop.** `rwa prove <screen>`. It builds, installs, captures and diffs.
   - Read the cluster lines (where, in dp, and by how much: `dx`, `dy`), fix one cause in the Compose code,
     rerun. `CANDIDATE` = pixels pass, frames not read; `PASS` needs both. Stop after about 20 iterations.
7. **Next screen.** Repeat 5-6. Shared components fixed on one screen improve the others; rerun
   earlier screens before you finish (`rwa prove --all`).
8. **Report.** `rwa report` writes the HTML proof board and `proof.gif`. `rwa report convert` writes the
   proof report (schema v0). Share both. Run `rwa shutdown` to restore the device.

## Rules in this pack

Ids are short; the full id is `expo-to-compose/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/fixtures.md](checklists/fixtures.md) | scaffold | all | `fixtures.*` (6) |
| [checklists/prove-loop.md](checklists/prove-loop.md) | prove, fix | all | `failures.*` (10) |
| [checklists/per-screen.md](checklists/per-screen.md) | port, fix | all | `per-screen.*` (7) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (15) |
| [mappings/controls-and-screens.md](mappings/controls-and-screens.md) | port, fix | all | `controls.*` (5) |
| [mappings/layout-rules.md](mappings/layout-rules.md) | port, fix | text, lists, forms | `text.*` (9) |
| [mappings/native-modules.md](mappings/native-modules.md) | port, fix | all | `modules.*` (14) |
| [mappings/navigation-and-state.md](mappings/navigation-and-state.md) | port, fix | navigation, state | `navigation.*`, `state.*` (15) |
| [mappings/pixel-snapping.md](mappings/pixel-snapping.md) | port, fix | all | `layout.*` (10) |

## Reading the proof output

On Android the `pt` in proof lines are dp: `scale` is `wm density / 160` (2.8125 px per dp on a 450 dpi screen); move
the native element by the opposite of `dx`/`dy` (1 px = 1 / scale dp). Frame rows: `ok` within 2 dp, `box` = RN reports
the stretched box and Compose the text box (fine). More: `checklists/prove-loop.md`, `checklists/thresholds.md`.
