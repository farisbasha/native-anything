---
name: rewrite-anything-expo-to-swiftui
description: Port a React Native / Expo app to SwiftUI one screen at a time, proving each screen matches the original on the iOS simulator with `rwa parity` (pixel ink-match + element frames). Use when asked to rewrite, migrate or port an RN/Expo app (or some of its screens) to native iOS / SwiftUI, or to check a SwiftUI screen against an RN screen.
---

# rewrite-anything pack: React Native to SwiftUI, one verified screen at a time

You port screens. The `rwa` CLI (rewrite-anything; `nativeany` also works) checks them. A screen is done only when
`rwa parity <screen>` prints **PASS**. Never mark a screen done on your own judgement,
and never edit thresholds, masks or flats to make a screen pass.

Requirements: macOS, Xcode with an iOS simulator runtime, Maestro, Node 20+. Run
`npx rewrite-anything doctor` first and fix every FAIL line.

## Guardrails

- **Do not change the React Native app.** It is the reference. Read it; never edit it (the only
  exception is adding `ios.bundleIdentifier` to `app.json` when `expo prebuild` needs one, and
  say so).
- **Keep a mapping file** (`MAPPING.md` next to the native app, template in
  `mappings/mapping-file-template.md`): every RN file -> Swift file, every layout rule used, every
  calibrated offset with the parity run that justified it.
- **Same data on both sides.** Dynamic routes (`/item/[id]`) need a seed hook that writes the same
  fixture into both apps (`checklists/fixtures.md`). Never compare a seeded screen with an empty one.
- **Honest results.** If a screen cannot reach the threshold, leave it as `close` and write down
  why. Do not crop, mask or re-shoot to hide a difference. Masks are only for content that is
  different by nature (clock, live date) and must be listed in the config with a reason.
- **Real SwiftUI.** Port to idiomatic SwiftUI (`@Observable` stores, `NavigationStack`, value
  types). Use the UIKit-backed helpers in `snippets/RNLayout.swift` only where RN's layout
  model differs (text wrapping, line height, text inputs, switches) and note each use.

## Method

1. **Inventory.** `npx rewrite-anything inventory <rn-app> --init`. Read `.nativeany/inventory.md`:
   routes, deep-link scheme, native modules with SwiftUI equivalents, suggested port order.
   `--init` writes a starter `nativeany.config.json`; fill in the TODOs (built `.app` path,
   fixture ids, screen names).
2. **Build the original once.** Release build for the simulator (bundle embedded, no Metro):
   `npx expo prebuild -p ios`, `pod install`, then `rwa capture --build` (retries the
   known Expo module-scan timeout once). Never `expo run:ios` (opens Simulator.app + Metro).
3. **Scaffold the SwiftUI app** next to the RN app: `Sources/`, `Info.plist`, `build.sh` from
   `snippets/` (swiftc fast path, a few seconds per build), `Router` from
   `snippets/NativeAnyRoute.swift` so `-NativeAnyRoute <route>` opens any screen, and
   `RNLayout.swift`. Port the theme tokens first (colours, spacing, radii, type scale) with the
   same names as the RN constants.
4. **Capture references.** `rwa capture` deep-links every route in the original app and
   saves screenshot + element hierarchy (cached per day: dates on screen change at midnight).
5. **Port one screen** in inventory order. Read the RN screen and every component it renders.
   Translate layout with `mappings/layout-rules.md` (it lists the traps that cost the most
   iterations). Port the data logic too (formatters, derived values), not just the look.
6. **Parity loop.** `rwa parity <screen>`. It builds, installs, captures and diffs.
   - Read the reasons and the cluster lines: each cluster says where (pt) and by how much the
     native content is off (`dx`, `dy`), or that no shift helps (wrong glyph, colour, size).
   - Fix the cause in the SwiftUI code, rerun. One cause per iteration. About 10-20 seconds
     per iteration without frames; the element-frame check (about 30 s) runs automatically
     once pixels pass.
   - `CANDIDATE` = pixels pass, frames not read yet. `PASS` needs both. `MISS` rows mean an
     accessibility label is missing or different: mirror RN's label (see layout rules).
   - Stop after about 20 iterations on one screen; mark it `close`, record what is left.
7. **Next screen.** Repeat 5-6. Shared components fixed on one screen improve the others; rerun
   earlier screens before you finish (`rwa parity --all`).
8. **Report.** `rwa report` writes the HTML parity board and `parity.gif`. Share both.

## Reading parity output

```
FAIL today #4  ink 97.2%  content 99.3%  raw 99.8%  largest cluster 121 px²
  - ink match 97.19% < 98.5%
  cluster 121 px² at [150,87 6x9] pt: native is off by dx=-2.33 dy=0.00 pt (aligning fixes 29%)
```

- **ink** (the score that counts): mismatched pixels / pixels that are not a flat surface colour.
  **raw** is shown only for reference; a white background inflates it.
- **cluster**: a solid blob of diff pixels; one over 150 px² fails even at high ink.
- **dx / dy**: move the native element by the opposite amount (1/3 pt = one pixel on 3x).
- Frame rows: `ok` within 2 pt, `box` = RN reports the stretched box and SwiftUI the glyph box
  (fine), `OFF` = misplaced, `MISS` = no native element with that label.

More detail: `checklists/parity-loop.md`. Thresholds and their evidence: `checklists/thresholds.md`.

## References

- `mappings/layout-rules.md`: RN -> SwiftUI layout and typography rules with evidence.
- `mappings/navigation-and-state.md`: expo-router / React Navigation -> NavigationStack,
  stores -> `@Observable`, deep links, the route hook.
- `checklists/fixtures.md`: seeding the same data into both apps.
- `checklists/parity-loop.md`: commands, outputs, timings, common failures.
- `checklists/thresholds.md`: what pass / close / fail mean and where the numbers come from.
- `mappings/mapping-file-template.md`: the mapping file template.
- Native modules -> iOS frameworks: run `rwa inventory`; the table is in its output.
