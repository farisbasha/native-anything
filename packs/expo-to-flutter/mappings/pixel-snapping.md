---
when: phase=port|fix, mode=app
level: should
check: review
evidence: examples/streakly-flutter/lib/rn_view.dart
---
# React Native to Flutter: layout and pixel snapping

Flutter's `Row`, `Column` and `Padding` keep fractional dp and never round, so at 2.625 or 2.8125 px per dp every box and every
line of text lands on different device pixels than in React Native. Port every `View` with `snippets/rn_view.dart` (`RNView`) and
every `Text` with `snippets/rn_text.dart` (`RNText`) instead of `Column` / `Row` / `Padding` / `Text`. `RNView` keeps Yoga's float
layout and does Yoga's rounding. Same approach as the Compose pack's `RNView` ([layout rules](../../expo-to-compose/mappings/pixel-snapping.md)).

What Yoga does (facebook/yoga, `yoga/algorithm/PixelGrid.cpp`, `roundLayoutResultsToPixelGrid`, in the React Native 0.88 tree;
[source](https://github.com/facebook/yoga/blob/main/yoga/algorithm/PixelGrid.cpp)):

| id | Rule | In `rn_view.dart` |
|---|---|---|
| layout.01 | Layout runs in floats (dp x density = px). Rounding happens afterwards, once per node, **relative to the parent** | `RenderRNView._compute` keeps float sizes and offsets; `performLayout` rounds when it places a child |
| layout.02 | Offset inside the parent: `round(offset)`, half rounds up, 0.0001 px tolerance (`YGRoundValueToPixelGrid`) | `rnRound`, `rnRoundOffset` |
| layout.03 | Size: `round(absoluteRight) - round(absoluteLeft)` from the UNROUNDED absolute edges, so a 18 dp (50.625 px) box can be 50 or 51 px tall depending on where it starts | `rnRoundExtent`, fed with the unrounded absolute origin that every `RNConstraints` carries down |
| layout.04 | A text node (`YGNodeTypeText`) rounds its offset **down** and its width **up** when fractional (`forceFloor` / `forceCeil`) | `RNNode.rnIsText`; `RenderRNText` |
| layout.05 | Flex: items with a fixed or content basis first, `flex: n` children share the rest (`remaining * n / total`), `flexShrink` children give back what is missing | `_computeLine`: basis, grow, shrink |
| layout.06 | `alignItems` default is `stretch`; `justifyContent: space-between` splits the free space; `gap` is between items | `RNAlign`, `RNJustify`, `gap` |
| layout.07 | `position: 'absolute'` is placed from the parent's border box | `RNItem(absolute: true, left:, top: ...)` |
| layout.08 | Lists that stack measured rows (`onLayout` heights plus a gap, each row at `translateY`) place row n at the running sum of the ROUNDED heights of rows above it | `RNView(stack: true)` |
| layout.09 | `useSafeAreaInsets().top` is a padding of the page, not a system-bar offset | `rnTopInset(context)` |
| layout.10 | `StyleSheet.hairlineWidth` is one device pixel | `rnHairline(context)` |

Text (`RNText`, evidence in [text-and-fonts.md](text-and-fonts.md)): the box and baseline come from Android's `StaticLayout`
through the `textBox` channel, the font size is `ceil(sp * density)` px, a text's width is `ceil` of the laid-out width. Flutter draws a
line on its baseline rounded to a whole logical pixel, so `RNText` shifts by the rounded baseline (text-and-fonts.md, row
"Baseline"). React Native 0.88's `+ 0.001 pt` block rounding (below, iOS) has no Android counterpart: at v0.88.1 only
`RCTTextLayoutManager.mm` calls `internal_roundTextMeasurementToPixelGrid`; Android measures through `FabricUIManager.measureText`,
whose sizes are the `Layout`'s whole pixels (all 21 Settings frames match at 0 dp on the emulator).

Strings with emoji or symbols (the gear, the flame, every habit icon): Flutter resolves their fallback fonts differently
(the gear is a colour emoji in Flutter and a monochrome symbol in Android: 29.7 dp wide against 22.9 dp) and rasterises and positions
colour glyphs about one pixel differently. `RNText` draws such a line with Android's own text renderer: the `renderText` channel
in `MainActivity.kt` draws the same `StaticLayout` as `textBox` on a bitmap and Flutter paints it pixel for pixel
(`nativeRaster`, on by default for strings with symbols; off in tests, where Flutter draws the text). Plain Latin text stays
Flutter text. RN's Android `Switch` is an AppCompat `SwitchCompat`: `RNSwitch` in the sample draws it with the geometry
measured from the original's pixels (track 14 dp, thumb 20 dp, 46.5 x 31 dp view).

**On iOS** `RNText` asks `snippets/ios/RwaChannels.swift` (the twin of `MainActivity.kt`): React Native's iOS text is TextKit
(`usesFontLeading = NO`, line height as min and max, baseline lifted by `(lineHeight - font.lineHeight) / 2`, size ceiled to the pixel
grid). `textBox` answers the box and baseline in px, `renderText` draws the line (PNG, optionally inside a wider box with `center` /
`right`), and every one-line string is painted from that bitmap (`nativeRaster`): Flutter-drawn text scored 76 to 92 % ink on iOS
(no SF size-dependent tracking, other rasterisation). `Switch` is a real `UISwitch` platform view (`rwa/switch`, 63 pt box, drawn
11/3 pt above the centred box). Measured on the original, not derived: a done card's accessibility label carries the check. iOS, original on React Native 0.88.0 or later only (0.87 and 0.81.5 round plainly): a measured text block's width and height are `ceil((pt + 0.001) * scale) / scale`, the 0.001 added once per block, so a size that is already whole pixels gains one (lineHeight 24 at 3x: 73 px; `epsilonPt`, [evidence](../../../docs/trust/ink-consistency.md)).

Limits of `RNView` (also in the file header): no baseline alignment, no `aspectRatio`, no `flexBasis` other than 0 and auto, no
min / max on a flexing child, a single proportional shrink pass, `flexWrap` only for items that keep their own size. A widget that
is not an `RNView` / `RNText` / `RNBox` is a leaf measured by its own size; wrap `Opacity`, `Semantics`, `GestureDetector`
around RN nodes freely, the container looks through them.

Run the tests of the helper with `flutter test` in the example (`examples/streakly-flutter/test/rn_view_test.dart` checks the
rounding with hand-worked numbers from `PixelGrid.cpp`; `screens_test.dart` lays out every screen).
