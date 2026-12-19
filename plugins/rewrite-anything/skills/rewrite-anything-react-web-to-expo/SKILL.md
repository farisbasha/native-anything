---
name: rewrite-anything-react-web-to-expo
description: Port a React web app to Expo (React Native) one state at a time, and check each state against the web original with `rwa web capture` and `rwa web compare` (structural comparison of texts, controls, order, geometry and colours). Use when asked to rewrite, migrate or port a React web app (or some of its pages) to Expo / React Native, or to check an Expo screen against a web page.
---

# rewrite-anything pack: React web to Expo, checked by structure

You port pages. The `rwa` CLI checks them. Web and native never match pixel for pixel (different text
engines, fonts, system bars), so `rwa web compare` reads both sides as element trees and judges what a
user sees: which texts and controls exist, in what order, where, how big, and in which colours.
A state is done only when `rwa web compare` prints **PASS** for it.

Status: experimental. Measured on six samples; the pre-registered runs 3, 4 and 5 did not all pass, the sixth (3 states, hosted emulator) did (see `proof/README.md`, `proof/guarita-log/run/README.md`).
On Android the tree has no link role, so a link that turns into a button is not detectable (`mappings/routing.md`): report
that limit. Not measured: Mobile Safari, iOS, scrolling beyond the first viewport, dark mode, animations, behaviour. Say so.

Requirements: Node 20+, Chrome or Chromium, an Android phone or emulator with `adb`, and Expo Go (or a
build of your port). Run `npx rewrite-anything doctor` first.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the web app, a tolerance, the viewport or an ignore rule to get a pass (K2, K4).

**No copying the answer.** Every number in the port (position, size, gap, width, colour, text) comes from the original's source (its
CSS, theme, markup and data) and from the platform rules in this pack, each of which has its evidence. The web captures show where
things ended up: read them to understand the structure and to check your port, never to paste a coordinate, a width, a colour or a
string out of them. When a check against a capture is off, find the source value or the platform rule that explains it; if there is
none, write the gap in your log instead of the number. A port that contains numbers read from the captures is not a port, and a
proof from it does not count.

With `rwa next` the step and this pack's rules for the unit are printed; otherwise follow the method and the rule files below.

## Method

1. **Pick the states.** List the pages and the states of each page you will port (first screen of a
   flow, an empty list, a list with data). Write them as a flow file for `rwa web capture`
   (`snippets/README.md`). Every state starts from a fresh load; do not rely on the previous state.
2. **Capture the original.** Build the web app, then
   `npx rewrite-anything web capture <built-dir> --flow flow.json --out web-ref`. The default device
   profile is the test phone in dp; pass `--device` for another one (`pre-port.05`). Open the screenshots and read them:
   they are a reference to read and to check against, not a source of numbers (see "No copying the answer").
3. **Scaffold the Expo app.** Port the theme tokens first (colours, radii, type scale) with the names
   the web code uses. Reuse data files and pure TypeScript (`utils/`, `types/`, data) unchanged.
4. **Port one state at a time.** First read the state's web tree (`snippets/web-outline.mjs`): which texts are runs, which are
   blocks, what sits in a row or a stack. Then use `mappings/text-structure.md`, `stacking.md`, `forms.md`, `layout-and-text.md`,
   `accessibility.md` and `routing.md`, and `tailwind.md` when the web code uses Tailwind. Every control gets the web's accessible name.
5. **Fidelity check, before you capture.** Run `checklists/fidelity.md` for the state: the same strings (none invented), the same
   text structure (block = own `Text`, inline run = nested `Text`), the same row or stack, labels, names, insets, colours.
6. **Launch your port** before a registered run (`contrib.pack-app.05`): dispatch `.github/workflows/port-launch.yml` with your `ci.json`.
   It builds the port, opens every route of the flow and reaches every state on the hosted emulator, and returns screenshots of the port and
   `opens.md` (opens and reached, yes or no). Fix what does not open or is not reached; copy the table into the sample's `LAUNCH.md`. You see
   only your port: no original, no comparison.
7. **Capture the port** on the phone with the same flow, into `native-out/` (adb steps in `examples/*/gate`: launch, tap by name,
   type, screenshot, tree dump; in-app tree source: `docs/rn-tree.md`).
8. **Compare.** `npx rewrite-anything web compare web-ref native-out`. Each finding names the element,
   the measured value, the tolerance and a fix hint. Fix one cause per iteration, rerun, repeat.
   Stop after about 15 iterations on one state and report what is left.
9. **Run the noise floor** before you claim a pass: capture each side twice and pass
   `--noise web-ref,web-ref2 --noise native-out,native-out2`. Tolerances can only widen from the floor.
10. **Write down what the check does not cover** (scrolling, dark mode, animation, behaviour, iOS) and
   test those another way.

## Rules in this pack

Ids are short; the full id is `react-web-to-expo/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (6) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (5) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (8) |
| [mappings/accessibility.md](mappings/accessibility.md) | port, fix | all | `a11y.*` (10) |
| [mappings/bootstrap-pages.md](mappings/bootstrap-pages.md) | port, fix | all | `layout.*` (7) |
| [mappings/determinism.md](mappings/determinism.md) | scaffold, port, fix | all | `determinism.*` (9) |
| [checklists/fidelity.md](checklists/fidelity.md) | port, fix, prove | all | `fidelity.*` (8) |
| [mappings/forms.md](mappings/forms.md) | port, fix | forms | `form.*` (14) |
| [mappings/layout-and-text.md](mappings/layout-and-text.md) | port, fix | all | `layout.*` (10) |
| [mappings/routing.md](mappings/routing.md) | port, fix | navigation, routing | `routing.*` (13) |
| [mappings/stacking.md](mappings/stacking.md) | port, fix | all | `stack.*` (10) |
| [mappings/tailwind.md](mappings/tailwind.md) | plan, scaffold, port, fix | styling, theme | `tw.*` (10) |
| [mappings/text-structure.md](mappings/text-structure.md) | port, fix | all | `text.*` (14) |

## What the check can and cannot see

- It reads text, controls (name, role), reading order, frames, and text and background colours.
  Text frames are the laid-out line boxes when both sides can say them (web driver, in-app React Native tree) and the
  declared colours are used; with `uiautomator` they are the drawn ink read from the screenshots.
- Text no user can see (`sr-only`) must exist as an `accessibilityLabel`, not as text.
- `uiautomator` cannot see painted boxes, font sizes or headings; a `Modal` is a separate window. Draw dialogs you want compared as an overlay.
- Inline runs: sibling inline elements are one text with spans on the web side, so the port needs one `Text` with nested `Text` (`text.02`).
- Colours under a blurring backdrop (`backdrop-filter`, a dialog's blurred scrim) are compared like any other: the original draws them the same every time, so a port without the blur, or with another scrim colour, is reported (seventh sample: dE 18 behind a dialog). This pack has no tested mapping for a backdrop blur yet (`expo-blur` is untested here): say so in your log if the original uses one.
- Colour differences below about 14 (CIE76) are not detected. A 5 % wider string in another font is not a defect.
- Decorative text is part of the tree (Unicode icons, ruby pinyin), so it must exist in the port.
