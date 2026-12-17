# Port log: Minimal-Todo, Android Views to Jetpack Compose

Every place where the pack was wrong or silent, in order, with the run that showed it. Rules that came out of it are in
`packs/android-views-to-compose/mappings/`.

## First complete run (kept as it is, before any fix)

Hosted run 49980845983, light, pixel_2 emulator, API 34. The port was written from the original's XML, Java and the captures of the
original only (frames and sampled colours of the references, runs 49977138077 and 49977176382).

| Screen | Verdict | Ink | Largest cluster | Frames matched / total | Worst frame |
|---|---|---|---|---|---|
| list | close | 98.37 % | 111 px² | 11 / 11 | 0 dp |
| menu | close | 98.15 % | 111 px² | 2 / 2 | 0 dp |
| add | fail | 88.06 % | 2777 px² | 5 / 5 | 0 dp |
| edit | fail | 80.83 % | 2777 px² | 11 / 11 | 0 dp |
| date | fail | 60.99 % | 65758 px² | 38 / 39 | 9.9 dp |
| settings | close | 97.85 % | 224 px² | 4 / 4 | 0 dp |
| about | close | 98.05 % | 111 px² | 7 / 7 | 0 dp |
| reminder | fail | 86.50 % | 156 px² | 5 / 5 | 2.3 dp |

0 of 8 pass (the line is 98.5 % ink, clusters up to 150 px², frames within 2 dp).

## Iterations

### Iteration 1 (run 49980845983 -> next)

Measured with a shift search (the offset that best moves the port's capture onto the original's, per region) and column scans:

1. **EditText underline is not the 9-patch box you think.** `abc_edit_text_material` is an inset drawable: 4 dp left and right, 10 dp
   top, 7 dp bottom, then a 2 dp line (activated, colorAccent) or a 1 dp line (default). Drawing the 9-patch over the whole field put the
   line 3 px low and 8 dp too wide. Rule: draw the line as a plain rectangle at `bottom - 7 dp - thickness`, `left + 4 dp`, `width - 8 dp`.
2. **TextInputLayout's floating label is 14 sp** (`hintTextAppearance` -> TextAppearance.AppCompat, 14 sp), not 12 sp, and sits 13 dp
   lower than the label's box suggests. Rule: read the hint text appearance, never guess the collapsed size.
3. **Default (unfocused) underline in a dark theme is a solid #606060 on #303030**, measured, not the 0x8A white the theme suggests
   (the 9-patch's own alpha multiplies with it).
4. **CoordinatorLayout anchor (`layout_anchor` + `anchorGravity=bottom|right`) centres the FAB on the anchor's bottom edge** minus its
   margin: the first draft was 4.9 dp left and 7.2 dp high.
5. Text widths at 12, 14 and 20 sp are about 3 % narrower in the port than in the original, at the same glyph height; at 16 and 18 sp
   they match. Cause open: a calibration screen (`/calib`, run 49983916647) draws the strings six ways next to a real TextView.
