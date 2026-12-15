# Proof

Experimental. What was measured, once, on one sample. Written 15 December 2026.

- Original: `shiyi-math-practice` (MIT), built with Vite, captured by `rwa web capture` in headless Chrome,
  mobile emulation 384 x 762 dp at 2.8125x (the app area of the test phone), frozen clock, seeded random, animations off.
- Port: [shiyi-expo](../examples/shiyi-expo), Expo SDK 58 in Expo Go 58.0.7 (development bundle, not a standalone
  build), on a Samsung SM-A226B (1080 x 2408, 450 dpi, Android 13, light mode, default font scale).
- Check: `rwa web compare`, default tolerances: position 8 dp by edge, text size 15 %, control size 10 %, +4 dp slack,
  colour distance 14 (CIE76), colours and text frames read from the screenshots.

## Result

| State | Verdict | Matched items | Worst position | Worst text size | Worst colour |
|---|---|---|---|---|---|
| home | PASS | 11 of 11 | 6.8 dp | 9 % | 1 |
| daily | PASS | 11 of 11 | 3.2 dp | 13 % | 1 |
| special | PASS | 11 of 11 | 2.8 dp | 6 % | 1 |
| special-session | PASS | 11 of 11 | 2.9 dp | 13 % | 1 |
| mistakes | PASS | 9 of 9 | 5.3 dp | 6 % | 1 |

Noise floor (same app captured twice): web 0 unmatched items and 0 difference; Android 0 unmatched items and
0 difference. Tolerances stayed at the defaults. A second full run gave the same numbers.

## Seeded defects

Ten defects, one at a time, built into the port and captured on the phone (home state):

| Defect | Caught | Finding kinds |
|---|---|---|
| missing text | yes | missing, extra, position |
| changed text | yes | text |
| missing control | yes | missing, extra, position |
| extra text | yes | missing, extra, position |
| swapped order of two cards | yes | position, order, relation |
| block shifted 40 dp | yes | missing, position |
| title 35 % larger | yes | missing, size, position |
| control 40 % shorter | yes | extra, position, size, relation |
| wrong text colour | yes | color |
| wrong card background | yes | background |

The faithful port produced no finding in any of the five states. The wrong card background (distance 19) was caught
only because it is above the tolerance of 14; a closer shade passes.

## Limits

- One sample, one phone, one font. Another Android device with another system font changes text widths.
- Chrome against Android only. Mobile Safari and iOS are not measured.
- First viewport only; no scrolling, dark mode, animation or behaviour.
- The Android tree has no painted boxes, font sizes or headings.
- The comparator was adjusted after the first native capture. Each change fixed a measurement error seen on this
  sample; none changed a tolerance. Changes: text frames are the drawn ink instead of layout boxes; position is judged
  by edge instead of centre; symbol-only glyphs are not compared on size; colours are sampled around the ink; a
  React Native control name's ", " separators and the U+FE0E selector are ignored; any uiautomator node with text
  counts as text; items touching the bottom of the visible area are skipped; the web driver restarts the random
  sequence after load. The mutation table above was run after the last change. Because the comparator was tuned on
  this sample, a second sample is the next test.
