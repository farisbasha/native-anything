---
name: rewrite-anything-expo-to-swiftui
description: Port a React Native / Expo app to SwiftUI one screen at a time, proving each screen matches the original on the iOS simulator with `rwa prove` (pixel ink-match + element frames). Use when asked to rewrite, migrate or port an RN/Expo app (or some of its screens) to native iOS / SwiftUI, or to check a SwiftUI screen against an RN screen.
---

# rewrite-anything pack: React Native to SwiftUI, one verified screen at a time

You port screens. The `rwa` CLI (rewrite-anything) checks them. A screen is done when
`rwa prove <screen>` prints **PASS**.

Requirements: macOS, Xcode with an iOS simulator runtime, Maestro, Node 20+. Run
`npx rewrite-anything doctor` first and fix every FAIL line.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the React Native app, a threshold, a mask or a flat to get a pass (K2, K4). The one exception is `ios.bundleIdentifier` in `app.json` when `expo prebuild` needs one (`pre-port.11`).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the
unit you port. Otherwise follow the method below and read the rule files in the table.

## Method

1. **Inventory.** `npx rewrite-anything inventory <rn-app> --init`. Read `.rewrite-anything/inventory.md`:
   routes, deep-link scheme, native modules with SwiftUI equivalents, suggested port order.
   `--init` writes a starter `rewrite-anything.config.json`; fill in the TODOs (built `.app` path,
   fixture ids, screen names).
2. **Build the original once.** Release build for the simulator (bundle embedded, no Metro):
   `npx expo prebuild -p ios`, `pod install`, then `rwa capture --build` (retries the
   known Expo module-scan timeout once). Never `expo run:ios` (opens Simulator.app + Metro).
3. **Scaffold the SwiftUI app** next to the RN app: `Sources/`, `Info.plist`, `build.sh` from
   `snippets/` (swiftc fast path, a few seconds per build), `Router` from
   `snippets/RwaRoute.swift` so `-RwaRoute <route>` opens any screen, and
   `RNLayout.swift` with `RNRounding.swift`. Declare `let rnTextRounding: RNTextRounding` from the original's
   `react-native` version (`.epsilon` for 0.88 and later, `.plain` before; rule text.11). Port the theme tokens first (colours, spacing, radii, type scale) with the
   same names as the RN constants.
4. **Capture references.** `rwa capture` deep-links every route in the original app and
   saves screenshot + element hierarchy (cached per day: dates on screen change at midnight).
5. **Port one screen** in inventory order. Read the RN screen and every component it renders.
   Translate layout with `mappings/layout-rules.md` (it lists the traps that cost the most
   iterations). Port the data logic too (formatters, derived values), not just the look.
6. **Prove loop.** `rwa prove <screen>`. It builds, installs, captures and diffs.
   - Read the reasons and the cluster lines: each cluster says where (pt) and by how much the
     native content is off (`dx`, `dy`), or that no shift helps (wrong glyph, colour, size).
   - Fix the cause in the SwiftUI code, rerun. One cause per iteration.
   - `CANDIDATE` = pixels pass, frames not read yet. `PASS` needs both. `MISS` rows mean an
     accessibility label is missing or different: mirror RN's label (see layout rules).
   - Stop after about 20 iterations on one screen; mark it `close`, record what is left.
7. **Next screen.** Repeat 5-6. Shared components fixed on one screen improve the others; rerun
   earlier screens before you finish (`rwa prove --all`).
8. **Report.** `rwa report` writes the HTML proof board and `proof.gif`. Share both.

## Rules in this pack

Ids are short; the full id is `expo-to-swiftui/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (4) |
| [checklists/fixtures.md](checklists/fixtures.md) | scaffold | all | `fixtures.*` (8) |
| [checklists/prove-loop.md](checklists/prove-loop.md) | prove, fix | all | `failures.*` (9) |
| [checklists/per-screen.md](checklists/per-screen.md) | port, fix | all | `per-screen.*` (6) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (11) |
| [mappings/controls-and-screens.md](mappings/controls-and-screens.md) | port, fix | all | `controls.*` (5) |
| [mappings/layout-rules.md](mappings/layout-rules.md) | port, fix | all | `box.*`, `text.*` (21) |
| [mappings/navigation-and-state.md](mappings/navigation-and-state.md) | port, fix | navigation, state | `navigation.*`, `state.*` (15) |

## Reading the proof output

Move the native element by the opposite of `dx`/`dy` (1/3 pt is one pixel on 3x). Frame rows: `ok` within 2 pt, `box` = RN
reports the stretched box and SwiftUI the glyph box (fine). One iteration takes 10 to 20 s without frames; the frame check
(about 30 s) runs once pixels pass. More: `checklists/prove-loop.md`, `checklists/thresholds.md`.
