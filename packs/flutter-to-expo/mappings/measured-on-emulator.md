# Rules measured on the emulator (Streaks, Material 3)

Found by comparing the Flutter original with the Expo port on the hosted emulator (`examples/streaks-expo`, Flutter 3.50.3,
Expo SDK 58, API 34 Pixel 6, 2.625 px/dp). A rule here is a measurement; if a later run disagrees, fix the rule.

## 1. Bottom system bar strip (API 34 and older)
A Flutter activity is not edge-to-edge at the bottom on Android 14 and older: the system keeps the navigation bar area
opaque and black. An Expo app paints its tab bar colour behind the gesture bar (first run: a 62052 px² solid cluster on
every screen). Wrap the root in a black `View` and reserve `insets.bottom` when `Platform.Version < 35`.

## 2. Theme tokens: compute, then verify by pixels
Compute the tonal palette from the seed with `@material/material-color-utilities` 0.3.0 (0.4.0 does not load under Node
ESM) and check four or five tokens against pixels of the original capture. In Streaks they matched exactly.

## 3. Text: exact boxes
- Use the M3 type scale (`englishLike2021`) from the pinned Flutter source; all styles use even leading distribution.
- Set `Text` `height` to `size * lineHeight` (fractional) with `includeFontPadding: false`. React Native rounds a line
  height up to whole pixels and the error adds up down a screen.
- React Native rounds font size up to whole device pixels, Flutter keeps fractions: 1 to 2 px glyph differences remain.

## 4. Strikethrough (`TextDecoration.lineThrough`)
React Native's `line-through` is thin and misplaced. Flutter draws Roboto's strikeout: 0.25 em above the baseline, 0.0488
em thick. Draw an absolutely positioned `View` over the measured first-line width; baseline is
`(box - (ascent + descent)) / 2 + ascent` (Roboto ascent 0.9277 em, descent 0.2441 em). Check the row in the capture.

## 5. Icons
`@expo/vector-icons` MaterialIcons has the baseline set only; `Icons.*_rounded` is another font. Use `@mui/icons-material`
`Rounded` path data with `react-native-svg`, and compare each icon to the original crop. MUI's `circle` elements are not
paths: copy them too (Meditate lost its head until added).

## 6. Semantics labels
Flutter merges the text of a widget's descendants with "\n" (`Drink water\n3 days streak`, `Today\nTab 1 of 2`). The
driver matches labels exactly, so give the container `accessible` and the same joined `accessibilityLabel`.

## 7. Elevation shadows
Neither native `elevation` nor the three `kElevationToShadow[6]` layers as `boxShadow` matched the FAB shadow (both darker
at every row). Sample a column through the original's shadow, fit one gaussian layer and use it as `boxShadow` (FAB:
alpha 0.28, y 5.5 dp, blur 8.3 dp, spread -0.8 dp). Re-fit per elevation.

## 8. ListTile leading
Measure the title's x in the original element tree and copy it (Streaks: 24 dp leading slot, title at 56).

## 9. Sub-pixel offsets remain
After rules 1 to 8, content in some containers sat 1 to 2 px off (cause not found). The port uses measured `translate`
nudges, each listed in the example `MAPPING.md`. Do them last, one measurement each, and re-measure.
