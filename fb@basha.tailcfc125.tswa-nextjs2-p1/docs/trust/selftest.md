# Judge self-test (app mode)

Fixture: Streakly RN (original) vs SwiftUI port, iPhone 16 simulator, iOS 26.4, light mode, recorded 12 Dec 2026 (final run of each screen; defects/ holds earlier real defective runs)

**Catch rate: 82/115 planted defects caught (71.3%)** across 27 defect types; 15 types caught in every screen. **False alarms: 4/15 benign probes + 0/5 clean pairs.** Real earlier defects caught: 6/6.

Noise floor: measured. The original was captured 3 times per screen on macos-26, iOS 26.5, Xcode 26.6, RWA CI iPhone 16, light mode (GitHub Actions run 49715778179 (ios-proof.yml, workflow_dispatch on chore/rename-rewrite-anything)) and compared with itself: worst ink match 100%, largest diff cluster 0 px², worst frame delta 0 pt. Measured on iOS 26.5; the committed local proof ran on iOS 26.4. Dark mode not measured here.

Thresholds: ink >= 98.5%, no solid diff cluster > 150 px², element frames within 2 pt.

## Planted defects

| Defect | Planted | Caught | Result | Fired by | Misses |
|---|---|---:|---|---|---|
| `shift-x-3pt` Text 3 pt too far right | 3 pt (9 px) | 5/5 | CAUGHT | frames-off, ink, cluster | - |
| `shift-y-3pt` Text 3 pt too low | 3 pt (9 px) | 5/5 | CAUGHT | frames-off, ink, cluster | - |
| `shift-y-1pt` Text 1 pt too low | 1 pt (3 px) | 2/5 | PARTIAL | ink | edit, habit, new |
| `safe-area-top-4pt` Wrong top safe-area inset (content 4 pt too low) | 4 pt (12 px) for everything under the status bar | 5/5 | CAUGHT | ink, cluster, surface, frames-off | - |
| `safe-area-bottom-8pt` Wrong bottom inset (bottom-anchored content 8 pt too high) | 8 pt (24 px) for the lowest 120 pt | 3/3 | CAUGHT | ink, cluster, surface, frames-off | - |
| `padding-4pt` Extra 4 pt padding pushes everything below down | 4 pt (12 px) | 5/5 | CAUGHT | ink, cluster, surface, frames-off | - |
| `narrower-4pt` Card or field 4 pt too narrow | 4 pt (12 px) off the right edge | 2/3 | PARTIAL | surface | settings |
| `font-size-115` Text 15 % too large | scale 1.15, anchored top-left | 4/5 | PARTIAL | frames-off, ink, cluster, surface | edit |
| `text-colour-red` Text colour wrong (red added) | +120 on the red channel of ink pixels | 4/5 | PARTIAL | cluster, ink, surface | edit |
| `text-colour-subtle` Text colour slightly off (+14 blue) | +14 on the blue channel of ink pixels (about #000 to #00000E) | 1/5 | PARTIAL | surface | edit, habit, settings, today |
| `opacity-50` Element at 50 % opacity | ink pixels blended 50 % toward the background | 4/5 | PARTIAL | cluster, ink, surface | edit |
| `surface-colour-wrong` Whole background the wrong surface colour | every background pixel 15 levels darker (about #FFFFFF to #F0F0F3) | 5/5 | CAUGHT | surface | - |
| `surface-colour-subtle` Whole background a few levels off | every background pixel 5 levels darker (about #FFFFFF to #FAFAFA) | 0/5 | MISSED | - | edit, habit, new, settings, today |
| `font-weight-bold` Font weight too heavy | strokes thickened by 1 px (0.33 pt) each side | 0/5 | MISSED | - | edit, habit, new, settings, today |
| `text-truncated-visual` Text visually truncated, label unchanged | right 45 % of the glyphs erased; accessibility label untouched | 3/5 | PARTIAL | ink, cluster, surface | edit, habit |
| `text-truncated-label` Text truncated with an ellipsis (label changes too) | right 45 % erased, label cut to 55 % plus an ellipsis | 5/5 | CAUGHT | frames-missing, ink, cluster, surface | - |
| `text-mirrored` Different text of the same size (glyphs mirrored) | one text box flipped left to right | 2/4 | PARTIAL | ink | edit, habit |
| `icon-hidden` Icon missing | one icon or emoji removed (pixels and tree) | 4/4 | CAUGHT | cluster, surface, frames-off, frames-missing, ink | - |
| `row-dropped` A row is missing (no re-flow) | one card or field removed, space left empty | 3/3 | CAUGHT | surface, frames-missing, ink, cluster | - |
| `row-dropped-reflow` A row is missing and the list re-flows | one card or field removed, everything below moves up | 3/3 | CAUGHT | ink, cluster, surface, frames-missing, frames-off | - |
| `rows-swapped` Two rows in the wrong order | first two equal-size rows swapped | 3/3 | CAUGHT | frames-off | - |
| `list-extra-item` One list item too many (off by one) | last row duplicated underneath | 2/2 | CAUGHT | ink, cluster, surface | - |
| `corner-radius-plus-8pt` Corner radius 8 pt larger | one card or field: measured corner radius + 8 pt (24 px) | 2/2 | CAUGHT | surface, ink | - |
| `border-removed` Hairline border missing | outer 1 pt (3 px) ring of one card or field painted as background | 0/3 | MISSED | - | edit, settings, today |
| `a11y-label-dropped` Accessibility label missing (pixels identical) | one labelled element removed from the tree only | 5/5 | CAUGHT | frames-missing | - |
| `a11y-label-wrong` Accessibility label wrong (pixels identical) | one label changed in the tree only | 5/5 | CAUGHT | frames-missing | - |
| `stray-element` Stray extra element in the tree (pixels identical) | one extra labelled element in the native tree only | 0/5 | MISSED | - | edit, habit, new, settings, today |

## False-alarm probes (the judge should pass these)

| Probe | Trials | False alarms | Result |
|---|---:|---:|---|
| `benign-dither` Colour dither +-2 on every pixel | 5 | 4 | FALSE-ALARM |
| `benign-text-box` SwiftUI glyph box narrower than the RN box | 5 | 0 | OK |
| `benign-status-bar` Clock and battery differ in the status bar | 5 | 0 | OK |

Sensitivity probe, counted in neither rate: `benign-subpixel` Everything 1 px (0.33 pt) to the right. The judge failed 5/5 (ink edit 94.6%, habit 98.14%, new 94.61%, settings 97.31%, today 97.76%). Not counted: the project itself treats 1/3 pt as a defect (calibrated offsets in examples/streakly-swiftui/MAPPING.md), so whether this is a false alarm is a judgement call. Drafted as a benign probe, moved to a sensitivity probe after the first run (disclosed).

Unmodified recorded pairs: edit PASS (99.82%), habit PASS (99.67%), new PASS (99.83%), settings PASS (98.94%), today PASS (98.93%).

## Real defects (earlier runs of the Streakly port)

| Run | Recorded verdict | Verdict now | Ink | Fired by |
|---|---|---|---:|---|
| edit-0001 (pixels only) | fail | fail | 94.71% | ink |
| edit-0004 | close | close | 99.76% | frames-off |
| new-0004 | fail | fail | 94.9% | ink, frames-off |
| settings-0001 (pixels only) | fail | fail | 89.25% | ink, cluster, surface |
| today-0001 (pixels only) | fail | fail | 96.43% | ink |
| today-0004 | fail | fail | 98.93% | frames-missing |

These were defects in the live port that were later fixed. The judge produced their recorded verdicts in the first place, so this is a regression check, not independent evidence.

## Misses and what they mean

- `shift-y-1pt` (partial): Below the 2 pt frame tolerance by design: a 1 pt error is inside what the judge accepts.
- `narrower-4pt` (partial): No note: see the table.
- `font-size-115` (partial): No note: see the table.
- `text-colour-red` (partial): No note: see the table.
- `text-colour-subtle` (partial): Deliberately subtle: pixelmatch ignores colour deltas under its 0.1 threshold.
- `opacity-50` (partial): No note: see the table.
- `surface-colour-subtle` (missed): Invisible to the eye and below the flat-colour tolerance; expected to pass.
- `font-weight-bold` (missed): No note: see the table.
- `text-truncated-visual` (partial): Pixels should catch it; the frame check cannot (the label is unchanged).
- `text-mirrored` (partial): No note: see the table.
- `border-removed` (missed): A 1 pt line is thin: erosion removes it from the diff. Expected miss.
- `stray-element` (missed): By design the judge lists extras but never fails on them: a SwiftUI tree legitimately has more nodes (Streakly: 20 native vs 14 RN on Settings).

## Limits

- Image-space approximations of source-level mistakes, applied to recorded captures; a real SwiftUI padding error also re-flows text anti-aliasing. Source-level mutants need the simulator.
- One app (Streakly), one device (iPhone 16), light mode, first viewport only; 5 screens, so a mutation has at most 5 trials.
- The element tree is mutated together with the pixels; mutants never exercise live accessibility-tree capture.
- Planted magnitudes are fixed in src/modes/app/selftest/mutations.ts and are never tuned to raise the catch rate.
