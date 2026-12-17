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

[`scripts/trust/aa-rejudge.mjs`](../../scripts/trust/aa-rejudge.mjs) re-judges each committed full-resolution original and
native capture with the band at 0, 1 and 2 (pixel checks only: ink, cluster, surface; frames are not recomputed here).
Output: [`aa-rejudge.json`](aa-rejudge.json). The capture sets, their geometry and the recorded report of each are listed in
[`capture-sets.json`](capture-sets.json), and [`check-captures.mjs`](../../scripts/trust/check-captures.mjs) proves in CI that
every set reproduces its recorded ink, content and raw match (within 0.01) and its largest cluster (exactly) before any
number here is used: all 39 screens do, so every "Band 0" value below equals the recorded value
([how that is kept true](reproducing-captures.md)).

**Correction (17 Dec).** An earlier version of this section re-judged the 393 px board thumbnails (`img/` of each board,
made by `rwa report`) as if they were captures, with a geometry searched for. That is why `swiftui-local` and `compose-a22`
"did not reproduce" and why hosted dark and the emulator Compose set were "close": thumbnails cannot reproduce numbers measured
on the full-size pair (the status-bar and home-indicator masks and every edge pixel differ). The flips that table listed for
`swiftui-local`, `compose-a22` and `both-natives` came from that error and are withdrawn. The captures themselves were
right all along: the local SwiftUI pairs were already committed in `examples/streakly-swiftui/trust/recorded`, the A22 pairs
are now committed next to their board, and the hosted sets were recovered from their workflow artifacts. `both-natives` is
a derived board with no captures of its own (its images are the thumbnails of the two sets above); it is no longer a row.

Verdict flips by band, on captures that reproduce their record (1 of 39 screens):

- **No verdict changes at any band** in the three iOS sets, the local A22 set, the Compose emulator sets (Streakly and
  Driftnote, whose seven screens all pass at band 0 since the Trash layout fix, 17 Dec) and the Flutter screens other than
  Settings (38 of 39 screens).
- **One flip, an Android-emulator pair with a different text rasteriser**: Flutter Settings (fail at band 0, pass at band 1
  and 2), the screen this research started from. An earlier version of this table listed three more flips on Driftnote
  Compose (Settings, Editor, History); those were measured on the first Driftnote Compose captures, taken before the React Native 0.81 text and layout rules
  (text.10 to text.15); on the current captures all seven screens pass at band 0, so there is nothing left to flip.
- None of the flips can be declared "only anti-aliasing": the table cannot show that, which is itself the finding. Under the
  adoption rule, fail-to-pass flips need that proof, so they count against the band.

The `streakly-swiftui-hosted-dark` rows below were judged, as recorded, with the light flats. With its dark flats Settings is 95.51, fail ([ink-consistency.md](ink-consistency.md), 17 Dec).

| Set | Screen | Recorded | Recorded ink | Band 0 ink / verdict | Band 1 | Band 2 |
|---|---|---|---:|---|---|---|
| streakly-swiftui-local | settings | pass | 98.94 | 98.94 / pass | 99.63 / pass | 99.98 / pass |
| streakly-swiftui-local | new | pass | 99.83 | 99.83 / pass | 99.99 / pass | 100 / pass |
| streakly-swiftui-local | edit | pass | 99.82 | 99.82 / pass | 99.99 / pass | 100 / pass |
| streakly-swiftui-local | today | pass | 98.93 | 98.93 / pass | 100 / pass | 100 / pass |
| streakly-swiftui-local | habit | pass | 99.67 | 99.67 / pass | 99.95 / pass | 99.95 / pass |
| streakly-swiftui-hosted-dark | settings | pass | 99.85 | 99.85 / pass | 99.93 / pass | 100 / pass |
| streakly-swiftui-hosted-dark | new | pass | 100 | 100 / pass | 100 / pass | 100 / pass |
| streakly-swiftui-hosted-dark | edit | pass | 100 | 100 / pass | 100 / pass | 100 / pass |
| streakly-swiftui-hosted-dark | today | pass | 99.93 | 99.93 / pass | 100 / pass | 100 / pass |
| streakly-swiftui-hosted-dark | habit | pass | 99.98 | 99.98 / pass | 100 / pass | 100 / pass |
| streakly-compose-a22 | settings | pass | 99.49 | 99.49 / pass | 100 / pass | 100 / pass |
| streakly-compose-a22 | new | pass | 98.64 | 98.64 / pass | 99.31 / pass | 100 / pass |
| streakly-compose-a22 | edit | pass | 98.87 | 98.87 / pass | 98.96 / pass | 100 / pass |
| streakly-compose-a22 | today | pass | 99.95 | 99.95 / pass | 100 / pass | 100 / pass |
| streakly-compose-a22 | habit | pass | 99.8 | 99.8 / pass | 100 / pass | 100 / pass |
| streakly-compose-emulator | settings | pass | 99.46 | 99.46 / pass | 100 / pass | 100 / pass |
| streakly-compose-emulator | new | pass | 99.96 | 99.96 / pass | 100 / pass | 100 / pass |
| streakly-compose-emulator | edit | pass | 99.93 | 99.93 / pass | 100 / pass | 100 / pass |
| streakly-compose-emulator | today | pass | 99.78 | 99.78 / pass | 100 / pass | 100 / pass |
| streakly-compose-emulator | habit | pass | 99.81 | 99.81 / pass | 100 / pass | 100 / pass |
| streakly-flutter-emulator | settings | close | 97.4 | 97.4 / fail | 98.79 / pass | 99.89 / pass |
| streakly-flutter-emulator | new | pass | 99.62 | 99.62 / pass | 99.96 / pass | 100 / pass |
| streakly-flutter-emulator | edit | pass | 99.33 | 99.33 / pass | 99.75 / pass | 99.98 / pass |
| streakly-flutter-emulator | today | pass | 99.08 | 99.08 / pass | 99.6 / pass | 99.99 / pass |
| streakly-flutter-emulator | habit | pass | 99.17 | 99.17 / pass | 99.74 / pass | 99.99 / pass |
| driftnote-swiftui-hosted-light | notes | pass | 99.9 | 99.9 / pass | 100 / pass | 100 / pass |
| driftnote-swiftui-hosted-light | search | pass | 99.79 | 99.79 / pass | 100 / pass | 100 / pass |
| driftnote-swiftui-hosted-light | sync | pass | 99.96 | 99.96 / pass | 100 / pass | 100 / pass |
| driftnote-swiftui-hosted-light | settings | pass | 99.98 | 99.98 / pass | 100 / pass | 100 / pass |
| driftnote-swiftui-hosted-light | editor | pass | 99.18 | 99.18 / pass | 99.22 / pass | 100 / pass |
| driftnote-swiftui-hosted-light | history | pass | 99.08 | 99.08 / pass | 99.17 / pass | 99.5 / pass |
| driftnote-swiftui-hosted-light | trash | pass | 99.44 | 99.44 / pass | 100 / pass | 100 / pass |
| driftnote-compose-emulator | notes | pass | 99.49 | 99.49 / pass | 99.97 / pass | 99.99 / pass |
| driftnote-compose-emulator | search | pass | 99.35 | 99.35 / pass | 99.58 / pass | 99.99 / pass |
| driftnote-compose-emulator | sync | pass | 99.6 | 99.6 / pass | 100 / pass | 100 / pass |
| driftnote-compose-emulator | settings | pass | 99.38 | 99.38 / pass | 99.97 / pass | 99.99 / pass |
| driftnote-compose-emulator | editor | pass | 99.74 | 99.74 / pass | 99.99 / pass | 100 / pass |
| driftnote-compose-emulator | history | pass | 99.51 | 99.51 / pass | 99.95 / pass | 99.99 / pass |
| driftnote-compose-emulator | trash | pass | 99.97 | 99.97 / pass | 99.99 / pass | 100 / pass |

## Decision and what would change it

Judge unchanged. The option stays in the code, off by default, so the table above can be reproduced and a future
idea can be measured the same way (`RWA_SELFTEST_EDGE_BAND=1 rwa selftest`; `node scripts/trust/aa-rejudge.mjs`; unit tests in
`test/edge-band.test.ts`).

What would change the decision: a selection rule that separates anti-aliasing pixels from defect pixels (it must keep
the two narrowly caught defects above), or a second held-out app where Flutter and Android text differ by less than
the line. Until then the honest status stays: Flutter text is painted by Flutter's rasteriser, 1.1 points under the
line on the screen with the least ink. Drawing the text with the platform renderer would pass but is not Flutter text.
