---
name: rewrite-anything-react-web-to-expo
description: Port a React web app to Expo (React Native) one state at a time, and check each state against the web original with `rwa web capture` and `rwa web compare` (structural comparison of texts, controls, order, geometry and colours). Use when asked to rewrite, migrate or port a React web app (or some of its pages) to Expo / React Native, or to check an Expo screen against a web page.
---

# rewrite-anything pack: React web to Expo, checked by structure

You port pages. The `rwa` CLI checks them. Web and native never match pixel for pixel (different text
engines, fonts, system bars), so `rwa web compare` reads both sides as element trees and judges what a
user sees: which texts and controls exist, in what order, where, how big, and in which colours.
A state is done only when `rwa web compare` prints **PASS** for it. Never edit tolerances to make a
state pass.

Status: experimental. Measured on two samples (a five-state single-page app and a five-route router app) with
headless Chrome against an Expo app on one Android phone. On the router sample every state first failed on `role`:
the Android tree has no link role, so an anchor shows as a button (see `mappings/routing.md`). The comparator now compares
link and button as one family against Android and prints an info note; a link turning into a button is not detectable there. Report that limit, do not
hide it. Not measured: Mobile Safari, iOS, scrolling beyond the first
viewport, dark mode, animations, behaviour. Say so in your report.

Requirements: Node 20+, Chrome or Chromium, an Android phone or emulator with `adb`, and Expo Go (or a
build of your port). Run `npx rewrite-anything doctor` first.

## Guardrails

- **Do not change the web app.** It is the reference. Read it; never edit it.
- **Same data on both sides.** Use the deterministic mode of the web driver and the same seed, clock
  and storage state in the port (`mappings/determinism.md`). Never compare a seeded page with an empty one.
- **Honest results.** If a state cannot pass, leave it failing and write down why. Do not hide an
  element, shrink a viewport or add an ignore rule to get a pass. An ignore rule is only for system UI
  (a dev banner) and needs a reason in your report.
- **Keep a mapping file** (`MAPPING.md` next to the port): web file to native file, and every rule you
  had to learn, with the compare run that showed it.

## Method

1. **Pick the states.** List the pages and the states of each page you will port (first screen of a
   flow, an empty list, a list with data). Write them as a flow file for `rwa web capture`
   (`snippets/README.md`). Every state starts from a fresh load; do not rely on the previous state.
2. **Capture the original.** Build the web app, then
   `npx rewrite-anything web capture <built-dir> --flow flow.json --out web-ref`. The default device
   profile is the test phone in dp; pass `--device` for another one. Open the screenshots and read them.
3. **Scaffold the Expo app.** Port the theme tokens first (colours, radii, type scale) with the names
   the web code uses. Reuse data files and pure TypeScript (`utils/`, `types/`, data) unchanged.
4. **Port one state at a time**, using `mappings/layout-and-text.md` for layout and text and
   `mappings/accessibility.md` for names and roles and `mappings/routing.md` for routes. Give every control the same accessible name the
   web page has.
5. **Capture the port** on the phone with the same flow, into `native-out/` (the examples in
   `examples/shiyi-expo/gate` and `examples/notes-expo/gate` show the adb steps: launch, tap by name, type into a
   field, screenshot, uiautomator dump; the second also shows Expo Router).
6. **Compare.** `npx rewrite-anything web compare web-ref native-out`. Each finding names the element,
   the measured value, the tolerance and a fix hint. Fix one cause per iteration, rerun, repeat.
   Stop after about 15 iterations on one state and report what is left.
7. **Run the noise floor** before you claim a pass: capture each side twice and pass
   `--noise web-ref,web-ref2 --noise native-out,native-out2`. Tolerances can only widen from the floor.
8. **Write down what the check does not cover** (scrolling, dark mode, animation, behaviour, iOS) and
   test those another way.

## What the check can and cannot see

- It reads text, controls (name, role), reading order, frames, and text and background colours
  (sampled from the screenshots, not from source).
- The Android tree comes from `uiautomator`: it cannot see painted boxes, font sizes or headings.
  Card backgrounds are checked through the controls that carry them.
- Colour differences below about 14 (CIE76) are not detected. A 5 % wider string in another font is
  not a defect.
- React Native `Modal` is a separate window: `uiautomator` shows only the dialog. Draw dialogs you want compared as an overlay.
- Decorative text is part of the tree (Unicode icons, ruby pinyin), so it must exist in the port.

Pitfalls and rules with their evidence are in `mappings/`.
