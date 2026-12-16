# What pass means

A screen passes when all of these hold (defaults, `thresholds` in the config can only be made
stricter by convention; loosening them must be explained on the board):

1. **Ink match >= 98.5%.** Ink pixels are pixels that are not a flat surface colour in either
   image (the config's `flats`: the app's background and card tokens). Status bar (62 pt) and
   home indicator (34 pt) are masked.
2. **No solid diff cluster over 150 px².** Solid = counted diff pixels whose whole 3x3
   neighbourhood also differs, so sub-pixel edge slivers do not count but a missing or moved
   element does.
3. **Every labelled RN element is found** in the native accessibility tree (same label).
4. **Each element within 2 pt** on x, y and height. Text-box rule: RN reports a stretched box,
   SwiftUI the glyph box; a native box inside the RN box with the same origin (or centre, or
   trailing edge for centred / right-aligned text) and height passes.

`close` = ink >= 96.5% and at least 80% of elements within 2 pt. `candidate` = pixels pass,
frames not read yet. `fail` = everything else.

## Where the numbers come from

The step-0 gate ported one screen (Streakly "Today", empty state) five times:

| Iteration | Raw | Ink | Note |
|---|---|---|---|
| v1 straight port | 99.29% | 91.67% | paragraph wrapped differently |
| v4 rules only | 99.81% | 97.29% | sub-point glyph offsets left |
| v5 calibrated | 99.92% | 98.87% | at most 1 px off |

Raw % barely moves (99.3 -> 99.9) while ink moves 91.7 -> 98.9, so raw is never used to pass.
98.5% sits between the rule-only and the calibrated port. The cluster definition was checked on
the same images: v5 has no solid cluster, v1 has one of 848 px².

`flats: "auto"` (colours covering at least 10% of the screen) is slightly more lenient than the
gate's hand-picked flats (v4 97.6% instead of 97.3%, v5 99.0% instead of 98.9%) but gives the
same verdicts. Prefer listing your surface tokens explicitly.

Accent fills (buttons, toggles, bars) count as ink, as in the gate. In the Streakly sample a much
stricter variant that also treats every colour covering 0.2% of the screen as flat (including
solid text colours) lowers Settings and Today from 98.9% to 95.7%: the threshold is tied to the
ink definition, so do not mix them.

These numbers come from light-mode screens with system fonts. Image-heavy or dark screens may
need their own flats; say so on the board.
