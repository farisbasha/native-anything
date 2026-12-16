# Rules measured on the emulator (Streaks, Material 3)

Each rule below was found by comparing the Flutter original with the Expo port on the hosted emulator
(`examples/streaks-expo`, Flutter 3.50.3, Expo SDK 58, API 34 Pixel 6, 1080x2400 at 2.625 px/dp). The evidence is the
run folders and the proof report from that example. A rule here is a measurement, not a guess; if a later run
disagrees, fix the rule.

## 1. The bottom system bar strip (API 34 and older)

A Flutter activity is not edge-to-edge at the bottom on Android 14 and older: the system keeps the navigation bar area
opaque and black below the app. An Expo app is always edge-to-edge, so it paints its tab bar colour behind the gesture
bar. Result in the first run: a 62052 px² solid cluster on every screen.

Rule: wrap the root in a black `View` and reserve `insets.bottom` as a black strip when `Platform.Version < 35`.
After the fix the cluster is gone on every screen.

## 2. Material 3 theme tokens: compute, then verify by pixels

Compute the tonal palette from the seed with `@material/material-color-utilities` (0.3.0; 0.4.0 does not load under
Node ESM) and check four or five tokens against pixels of the original capture (surface, primaryContainer,
surfaceContainerLow, primary, surfaceContainer). In this app they matched exactly. Do not eyeball colours.

## 3. Text: exact boxes, not rounded ones

- Use the M3 type scale (`englishLike2021`: size, weight, letter spacing, height) from the Flutter source of the pinned
  version. All styles use even leading distribution.
- Set the `Text` `height` to `size * height` (fractional) and `lineHeight` to a value whose rounding gives the same
  line, with `includeFontPadding: false`. React Native rounds a line height up to a whole pixel, and the error adds up
  down a screen; a fractional `height` keeps sums equal to Flutter's.
- React Native rounds the font size up to whole device pixels, Flutter keeps fractions. This leaves 1 to 2 px of
  glyph position difference and slightly different edges. It is the main reason text-heavy screens sit at 96 to 97 %
  ink before nudges.

## 4. Strikethrough (`TextDecoration.lineThrough`)

React Native's `line-through` is thin and uses the wrong height. Flutter draws Roboto's strikeout: 0.25 em above the
baseline, 0.0488 em thick, in the decoration colour. Draw it as an absolutely positioned `View` over the measured
first-line width, with the baseline taken from the even-leading formula
`(box - (ascent + descent)) / 2 + ascent` (Roboto ascent 0.9277 em, descent 0.2441 em).

## 5. Icons

`@expo/vector-icons` MaterialIcons has the baseline set only. Flutter's `Icons.*_rounded` are a different font.
Use the path data from `@mui/icons-material` (the `Rounded` variants) with `react-native-svg`. Check each icon
against the original crop: Meditate (`self_improvement`) has a circle head in MUI, so its path data needs the head
added when only `path` elements are copied.

## 6. Semantics labels

Flutter merges the text of a widget's descendants with "\n" into one label (`Drink water\n3 days streak`,
`Today\nTab 1 of 2`). The driver matches elements by exact label, so mirror that: `accessible` plus an
`accessibilityLabel` with the same joined string on the container.

## 7. Elevation shadows

Neither the native `elevation` nor the three `kElevationToShadow[6]` layers (as `boxShadow`) matched the FAB's shadow on
the emulator: both were darker than the original at every sampled row (a 284 px² and a 2061 px² flat-surface cluster).
Sample a column through the original's shadow, fit one gaussian layer (alpha, y offset, sigma, spread) and use that as a
`boxShadow` (FAB, 56 dp: alpha 0.28, y 5.5 dp, blur 8.3 dp, spread -0.8 dp). Re-fit for other elevations.

## 8. ListTile leading

`ListTile` reserves a 40 dp leading slot only when the leading widget needs it; a 24 dp icon with `minLeadingWidth`
24 and a 16 dp gap puts the title at 56. Measure the title's x in the original element tree and copy it.

## 9. Fractional layout leaves sub-pixel offsets

After the rules above, content inside some containers still sat 1 to 2 px off (tile icon and text, summary text, the
large title). The cause was not found. The port applies measured `translate` nudges on those elements and the example
`MAPPING.md` lists them. Treat nudges as the last step, record each, and re-measure; they are not a substitute for
rules 1 to 8.
