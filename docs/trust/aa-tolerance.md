# Anti-aliasing tolerance in the pixel judge: measured, not adopted

Question (16 Dec, Flutter lane): can the pixel comparator treat sub-pixel glyph-edge anti-aliasing differences as
noise **for every pack** (not just Flutter) without reducing the judge's power? Rule set beforehand: implement it behind
a judge option; adopt only if `rwa selftest` catches no fewer planted defects, no new false pass appears on a planted
text defect (wrong text, wrong colour, larger type, shifted block, missing text), false alarms do not rise, and no
committed verdict flips from fail to pass except where the only difference is anti-aliasing. No threshold loosening
and no waiver.

**Answer: no. Not adopted.** Every variant that excuses enough edge pixels to matter loses planted defects that the
current judge catches, and the milder variants do not even reach the Flutter line. `expo-to-flutter` stays
experimental at 4 of 5 screens; the judge is unchanged (committed `selftest.json` is byte-identical to a fresh run,
apart from the tool version).

## What the Flutter residual is

Settings of the Streakly Flutter port (emulator run 49854046830, committed in
[`examples/streakly-flutter/aa-captures`](../../examples/streakly-flutter/aa-captures)): 97.4 % ink, 1,687 counted
pixels out of 64,978 ink pixels, no diff cluster, 21 of 21 frames at 0.0 dp. Looking at the counted pixels:

- They are not faint. About 1,350 of the 1,687 differ by 130 levels of luminance or more (a dark pixel against an
  almost white one): they are whole-pixel flips on the first or last row of a stem (baselines, x-height tops), not a
  slightly different grey. Only about 265 differ by 90 levels or less.
- The port's total ink is about 1.6 % heavier overall (summed darkness 24.24 M against 23.87 M), with no drift along
  a line. It is a different rasteriser's vertical edge placement, the same glyph shapes.

## Variants implemented and measured

All variants live behind one option of the production pixel comparator (`edgeBandPx`, default 0 = off, the judge as
before): a counted diff pixel is excused when, within the band, the other capture has a pixel that matches it at the
pixelmatch threshold, in **both** directions. It is a position tolerance for edges, not a colour tolerance: a colour
that appears nowhere near the pixel in the other capture is still counted. Excused pixels leave the ink score and the
cluster check. Run with `RWA_SELFTEST_EDGE_BAND=<px> [RWA_SELFTEST_EDGE_SHAPE=cross] [RWA_SELFTEST_EDGE_MATCH=<share>] rwa selftest` (research knobs, not CLI surface).

| Variant | Planted caught (was 82 of 115) | Benign false alarms (was 4 of 15) | Clean pairs | Real earlier defects | Flutter settings ink (was 97.4) |
|---|---:|---:|---:|---:|---:|
| off (current judge) | 82 | 4 | 5 of 5 pass | 6 of 6 | 97.4, fail |
| band 1 px, box 3x3 | **80** | 0 | 5 of 5 pass | 6 of 6 | 98.79, pass |
| band 1 px, cross (4 neighbours) | **80** | 1 | 5 of 5 pass | 6 of 6 | 98.49, fail |
| band 1 px, box, colour match at half the threshold | **80** | 1 | 5 of 5 pass | 6 of 6 | 98.46, fail |
| band 2 px, box 5x5 | **76** | 0 | 5 of 5 pass | 6 of 6 | 99.89, pass |

(`benign-subpixel`, the 1 px shift sensitivity probe that is counted in neither rate, goes from 5 of 5 failing to 0 of
5 with the box band: the band by construction hides a one-pixel position error.)

Planted defects that stop being caught (same fixture, same fixed magnitudes):

| Variant | Lost | Ink before, after (line is 98.5) |
|---|---|---|
| band 1, box / cross / strict | Text 1 pt too low, Today | 98.38 to 99.46 / 99.28 / 99.32 |
| band 1, box / cross / strict | Corner radius 8 pt larger, Settings | 97.97 to 98.66 / 98.51 / 98.63 |
| band 2 (also) | Text 3 pt too low, Today | 97.30 to 98.61 |
| band 2 (also) | Text 1 pt too low, Settings | 97.60 to 99.40 |
| band 2 (also) | Different text (glyphs mirrored), Settings and Today | 96.95 / 97.33 to 98.64 / 98.67 |

Band 2 therefore fails the rule on **wrong text** and on a **shifted block** (3 pt), two of the five defect classes the
owner named; band 1 loses a 1 pt shift and a corner radius, both caught narrowly today. Under every variant the
other planted types (wrong colour, larger type, missing text, rows, icons, labels) are caught exactly as before.

Per defect type, caught trials (the full per-trial result is `selftest.json` of each run):

| Defect type | off | band 1 box | band 1 cross | band 1 strict | band 2 box |
|---|---:|---:|---:|---:|---:|
| Text 3 pt too far right | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| Text 3 pt too low | 5/5 | 5/5 | 5/5 | 5/5 | 4/5 |
| Text 1 pt too low | 2/5 | 1/5 | 1/5 | 1/5 | 0/5 |
| Wrong top safe-area inset (content 4 pt too low) | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| Wrong bottom inset (bottom-anchored content 8 pt too high) | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 |
| Extra 4 pt padding pushes everything below down | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| Card or field 4 pt too narrow | 2/3 | 2/3 | 2/3 | 2/3 | 2/3 |
| Text 15 % too large | 4/5 | 4/5 | 4/5 | 4/5 | 4/5 |
| Text colour wrong (red added) | 4/5 | 4/5 | 4/5 | 4/5 | 4/5 |
| Text colour slightly off (+14 blue) | 1/5 | 1/5 | 1/5 | 1/5 | 1/5 |
| Element at 50 % opacity | 4/5 | 4/5 | 4/5 | 4/5 | 4/5 |
| Whole background the wrong surface colour | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| Whole background a few levels off | 0/5 | 0/5 | 0/5 | 0/5 | 0/5 |
| Font weight too heavy | 0/5 | 0/5 | 0/5 | 0/5 | 0/5 |
| Text visually truncated, label unchanged | 3/5 | 3/5 | 3/5 | 3/5 | 3/5 |
| Text truncated with an ellipsis (label changes too) | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| Different text of the same size (glyphs mirrored) | 2/5 | 2/5 | 2/5 | 2/5 | 0/5 |
| Icon missing | 4/4 | 4/4 | 4/4 | 4/4 | 4/4 |
| A row is missing (no re-flow) | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 |
| A row is missing and the list re-flows | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 |
| Two rows in the wrong order | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 |
| One list item too many (off by one) | 2/2 | 2/2 | 2/2 | 2/2 | 2/2 |
| Corner radius 8 pt larger | 2/3 | 1/3 | 1/3 | 1/3 | 1/3 |
| Hairline border missing | 0/3 | 0/3 | 0/3 | 0/3 | 0/3 |
| Accessibility label missing (pixels identical) | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| Accessibility label wrong (pixels identical) | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| Stray extra element in the tree (pixels identical) | 0/5 | 0/5 | 0/5 | 0/5 | 0/5 |
| Colour dither +-2 on every pixel | 4/5 false alarms | 0/5 false alarms | 1/5 false alarms | 1/5 false alarms | 0/5 false alarms |
| SwiftUI glyph box narrower than the RN box | 0/5 false alarms | 0/5 false alarms | 0/5 false alarms | 0/5 false alarms | 0/5 false alarms |
| Everything 1 px (0.33 pt) to the right | 5/5 false alarms | 0/5 false alarms | 1/5 false alarms | 0/5 false alarms | 0/5 false alarms |
| Clock and battery differ in the status bar | 0/5 false alarms | 0/5 false alarms | 0/5 false alarms | 0/5 false alarms | 0/5 false alarms |


## Why it cannot work as a global tolerance (arithmetic, not taste)

The ink line has 1.5 points of headroom (98.5 of 100). The Flutter residual needs about 1.1 points of excuse. The
planted defects the judge catches today are caught by 0.1 to 0.5 points (corner radius 97.97, 1 pt shift 98.38). Any
rule that gives back 1.1 points to every pack gives those defects back too, unless it can tell an anti-aliasing pixel
from a defect pixel. At the pixel level it cannot: a one-pixel flip on a stem end looks the same whether Flutter's
rasteriser placed it or a 1 pt-too-low label did.

## Other candidates considered

| Candidate | Result |
|---|---|
| Compare coverage (grey level against the local background and text colour), not colour, with a tolerance | Not built: the counted pixels are binary flips, so a coverage tolerance below about 35 % rescues at most the 265 faint ones (ink 97.8 at best) and above that it is the band again. |
| Per glyph-box edge band | The same pixels as the band inside text boxes only; the lost defects (text shifted 1 pt, radius) are text and card edges too. Not built. |
| SSIM-like structural score inside text boxes | Would need a new threshold calibrated on this one app and would score a 1 pt shift and an AA difference alike at the glyph scale. Not built; it would also be a loosening of the ink rule. |
| Learn per-pixel edge variance from the noise-floor run | The noise floor compares the original with itself: 100 % on all 5 iOS screens (run 49715778179) and on 4 of 5 Android emulator screens (97.7 % on today, run 49831479959). Flutter against Android is a systematic difference between two rasterisers, not run-to-run noise, so there is no variance to learn. |
| A profile-declared "different rasteriser" waiver | Out of bounds: no pass-by-waiver. |

## Re-judge of every committed capture pair

[`scripts/trust/aa-rejudge.mjs`](../../scripts/trust/aa-rejudge.mjs) re-judges each committed original and native
capture with the band at 0, 1 and 2 (pixel checks only: ink, cluster, surface; frames are not recomputed here).
Output: [`aa-rejudge.json`](aa-rejudge.json). The geometry of older captures is not stored, so the script searches for
the one that reproduces the recorded ink; where none does, the pair is informational and is marked.

How well each set reproduces its recorded numbers: the selftest recorded pairs (5) and hosted dark new, edit and habit
reproduce exactly; hosted dark settings and today, and the emulator Compose set, are close but not exact (within 0.05
to 0.9 points: the committed images are not always the final iteration); `swiftui-local` and `compose-a22` do not
reproduce (their stored geometry is unknown). Verdict flips by band:

- **No verdict changes at any band** in the selftest recorded pairs, the hosted dark set and the emulator Compose set.
- Flips exist only where the pair does not reproduce its record, plus Flutter: `swiftui-local settings` (fail, fail,
  pass at band 2), `compose-a22 edit` (fail at band 0, pass at band 1), `both-natives-android edit` (pass at band 2),
  `both-natives-ios settings` (pass at band 2) and the Flutter settings (fail at band 0, pass at band 1 and 2).
- None can be declared "only anti-aliasing": the table cannot show that, which is itself the finding. Under the
  adoption rule, fail-to-pass flips need that proof, so they count against the band.

| Set | Screen | Recorded | Context | Band 0 ink / verdict | Band 1 | Band 2 |
|---|---|---|---|---|---|---|
| swiftui-local-ios26.4 | settings | pass | recorded 98.94, got 93.88 | 93.88 / fail | 98.34 / fail | 99.56 / pass |
| swiftui-local-ios26.4 | new | pass | recorded 99.83, got 99.36 | 99.36 / pass | 99.78 / pass | 99.97 / pass |
| swiftui-local-ios26.4 | edit | pass | recorded 99.82, got 99.36 | 99.36 / pass | 99.78 / pass | 99.97 / pass |
| swiftui-local-ios26.4 | today | pass | recorded 98.93, got 98.5 | 98.5 / pass | 99.81 / pass | 99.98 / pass |
| swiftui-local-ios26.4 | habit | pass | recorded 99.67, got 99.1 | 99.1 / pass | 99.7 / pass | 99.89 / pass |
| swiftui-hosted-dark-ios26.5 | settings | pass | recorded 99.85, got 99.87 | 99.87 / pass | 99.95 / pass | 99.99 / pass |
| swiftui-hosted-dark-ios26.5 | new | pass | reproduces recorded ink | 100 / pass | 100 / pass | 100 / pass |
| swiftui-hosted-dark-ios26.5 | edit | pass | reproduces recorded ink | 100 / pass | 100 / pass | 100 / pass |
| swiftui-hosted-dark-ios26.5 | today | pass | recorded 99.93, got 99.9 | 99.9 / pass | 99.97 / pass | 99.99 / pass |
| swiftui-hosted-dark-ios26.5 | habit | pass | reproduces recorded ink | 99.98 / pass | 99.99 / pass | 100 / pass |
| compose-a22 | settings | pass | recorded 99.49, got 99.87 | 99.87 / pass | 100 / pass | 100 / pass |
| compose-a22 | new | pass | recorded 98.64, got 99.58 | 99.58 / pass | 99.99 / pass | 100 / pass |
| compose-a22 | edit | pass | recorded 98.87, got 97.72 | 97.72 / fail | 99.03 / pass | 99.75 / pass |
| compose-a22 | today | pass | recorded 99.95, got 99.96 | 99.96 / pass | 100 / pass | 100 / pass |
| compose-a22 | habit | pass | recorded 99.8, got 99.85 | 99.85 / pass | 99.97 / pass | 100 / pass |
| compose-emulator | settings | pass | recorded 99.46, got 99.81 | 99.81 / pass | 99.89 / pass | 99.92 / pass |
| compose-emulator | new | pass | recorded 99.96, got 99.98 | 99.98 / pass | 100 / pass | 100 / pass |
| compose-emulator | edit | pass | recorded 99.93, got 99.15 | 99.15 / pass | 99.64 / pass | 99.91 / pass |
| compose-emulator | today | pass | recorded 99.78, got 100 | 100 / pass | 100 / pass | 100 / pass |
| compose-emulator | habit | pass | recorded 99.81, got 100 | 100 / pass | 100 / pass | 100 / pass |
| both-natives-android | settings | - | unverified (no recorded number) | 97.15 / fail | 97.27 / fail | 97.27 / fail |
| both-natives-android | new | - | unverified (no recorded number) | 98.52 / pass | 98.91 / pass | 98.92 / pass |
| both-natives-android | edit | - | unverified (no recorded number) | 96.75 / fail | 98.01 / fail | 98.7 / pass |
| both-natives-android | today | - | unverified (no recorded number) | 98.63 / pass | 98.67 / pass | 98.67 / pass |
| both-natives-android | habit | - | unverified (no recorded number) | 99.16 / pass | 99.28 / pass | 99.3 / pass |
| both-natives-ios | settings | - | given | 93.88 / fail | 98.34 / fail | 99.56 / pass |
| both-natives-ios | new | - | given | 99.36 / pass | 99.78 / pass | 99.97 / pass |
| both-natives-ios | edit | - | given | 99.36 / pass | 99.78 / pass | 99.97 / pass |
| both-natives-ios | today | - | given | 98.5 / pass | 99.81 / pass | 99.98 / pass |
| both-natives-ios | habit | - | given | 99.1 / pass | 99.7 / pass | 99.89 / pass |
| flutter-emulator-49854046830 | settings | - | given | 97.4 / fail | 98.79 / pass | 99.89 / pass |
| flutter-emulator-49854046830 | new | - | given | 99.62 / pass | 99.96 / pass | 100 / pass |
| flutter-emulator-49854046830 | edit | - | given | 99.33 / pass | 99.75 / pass | 99.98 / pass |
| flutter-emulator-49854046830 | today | - | given | 99.08 / pass | 99.6 / pass | 99.99 / pass |
| flutter-emulator-49854046830 | habit | - | given | 99.17 / pass | 99.74 / pass | 99.99 / pass |

## Decision and what would change it

Judge unchanged. The option stays in the code, off by default, so the table above can be reproduced and a future
idea can be measured the same way (`RWA_SELFTEST_EDGE_BAND=1 rwa selftest`; `node scripts/trust/aa-rejudge.mjs`; unit tests in
`test/edge-band.test.ts`).

What would change the decision: a selection rule that separates anti-aliasing pixels from defect pixels (it must keep
the two narrowly caught defects above), or a second held-out app where Flutter and Android text differ by less than
the line. Until then the honest status stays: Flutter text is painted by Flutter's rasteriser, 1.1 points under the
line on the screen with the least ink. Drawing the text with the platform renderer would pass but is not Flutter text.
