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

## 9. Yoga rounds every nested offset; Flutter does not
Cause of the 1 px offsets (found on Today): Yoga rounds each node's offset inside its parent to whole pixels (half up, text nodes down), so
errors add up with nesting; Flutter keeps floats. Example at 2.625 px/dp: list padding 20 dp (52.5 px) + tile padding 14 dp (36.75 px)
is 89.25 px in Flutter and 53 + 37 = 90 px in RN. `src/fx.ts` `shift(chain)` returns the dp translation that puts a node where Flutter
paints it (chain = each ancestor's offset in its parent, outermost first); `within(parent, child)` for a node inside an already shifted parent.
With it the tile icon, tile titles, ring and ring text land at 0 px without hand nudges (run on the emulator: Today 98.7 % with the rule
alone for x). It does not remove all of it: text inside a card was still 1 to 2 px right (the summary title and message, the streak line)
and the large title 1 px right and 2 px above Flutter's; those and the vertical 1 px offsets are kept as labelled nudges (cause not found).

## 10. Screens with a focused text field
The Flutter engine started no IME on the emulator (hardware keyboard on) while React Native did, which adds a 24 dp IME bar and moves
the whole sheet. The proof build sets `EXPO_PUBLIC_RWA_PROOF=1` and the field skips `showSoftInputOnFocus`; the product build is unchanged.
