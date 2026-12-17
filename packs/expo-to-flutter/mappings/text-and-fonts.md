# Text and fonts: React Native on Android to Flutter

Evidence: the Streakly Flutter port ([`ui.dart`](../../../examples/streakly-flutter/lib/ui.dart), [`MainActivity.kt`](../snippets/MainActivity.kt)),
its proof run ([proof](../proof/README.md)), and the upstream docs linked per row. Text is where an RN and a Flutter screen differ most, because
React Native asks Android's text stack for the layout and Flutter lays text out itself.

| React Native (Android) | Flutter | Why / trap |
|---|---|---|
| `fontSize: 15` is rounded **up** to a whole device pixel (`ceil(sp * density)`) | `fontSize = ceil(sp * dpr) / dpr`, with `TextScaler.noScaling` on the `Text` and the font scale applied by you first | At 2.8125 px/dp, 15 sp is 42.19 px: RN draws 43. Flutter draws 42.19 unless you round. `Txt` in `snippets/rn_text.dart` does it. [RN text style props](https://reactnative.dev/docs/text-style-props). |
| Line box = the height and baseline of the `StaticLayout` RN builds (font padding included, fallback fonts for emoji and symbols grow it, `lineHeight` goes through `CustomLineHeightSpan`), in whole pixels | Ask Android for the same numbers over a platform channel (`textBox` in `snippets/MainActivity.kt`: height and baseline of one line), then `TextStyle(height: box / fontSize, leadingDistribution: TextLeadingDistribution.even)` inside a `StrutStyle(forceStrutHeight: true)` and shift the paint to RN's baseline | Flutter's natural line is the font's ascent plus descent, a few px shorter, so everything below a text moves up; `Paint.fontMetricsInt` alone is off by one pixel at some sizes. [TextStyle.height](https://api.flutter.dev/flutter/painting/TextStyle/height.html). |
| Baseline sits `-top` px below the top of the box | A paint-only shift by `(wanted baseline) - (Flutter's baseline rounded to a whole logical pixel)`: `bl / dpr - (computeDistanceToActualBaseline(alphabetic) + 0.5).floorToDouble()` | `even` leading puts the baseline at `(box - (ascent + descent)) / 2 + ascent`; RN's is `-top`. SkParagraph draws the glyphs on that baseline **rounded to a whole logical pixel** (`SkScalarFloorToScalar(baseline + 0.5)`, skia `modules/skparagraph/src/TextLine.cpp`), while `computeDistanceToActualBaseline` returns it unrounded. Shifting by the unrounded value leaves text up to half a dp off: at 2.625 px/dp, 13-14 sp (35/37 px) 1 px low and 15-17 sp (40/42/45 px) 1 px high, 50 of the 81 sizes from 20 to 100 px. That cost Streakly Settings 2.2 points of ink on the emulator (run 49854046830: 97.40, 99.57 with the text rows moved back). `examples/streakly-flutter/test/baseline_test.dart` renders `RNText` at every size and checks the row. The shift does not change layout, so it cannot move neighbours. In tests give the `StrutStyle` the text's family too, or the strut takes the test font and the baseline is wrong. |
| `lineHeight: 22` (exact) | The same box, `ceil(22 * dpr)` px, with the baseline rule of RN's `CustomLineHeightSpan` (centre the extra, rounding up at the top; clamp when the box is smaller than the font's box) | Used for glyph buttons (`‹`, `✓`, `+`). The clamp cases are in `Txt`. |
| Emoji and symbols (`> U+2000`) fall back to another font whose metrics grow the line | Keep Flutter's natural line, with `minHeight` = the font's RN box | RN does the same; forcing the RN box would clip or shift the glyph. |
| Emoji and symbols (U+2699 gear, habit icons) | `RNText` draws the line with Android's own renderer (`renderText` channel: the same `StaticLayout` on a bitmap) | Flutter's fallback picked a colour emoji where RN draws a monochrome symbol (29.7 dp against 22.9 dp wide) and places colour glyphs about a pixel off. |
| `fontWeight: '700'` | `FontWeight.w700` | Numeric weights map one to one. On a device whose default font is static, both pick the nearest face. |
| System font (no `fontFamily`) | No `fontFamily` | Both use the device's default sans. |
| `letterSpacing: 0.4` (dp) | `letterSpacing: 0.4` (logical px = dp) | Same unit. |
| `fontVariant: ['tabular-nums']` | `fontFeatures: [FontFeature.tabularFigures()]` | |
| `numberOfLines: 1` | `maxLines: 1, overflow: TextOverflow.ellipsis` | |
| `textTransform: 'uppercase'` | `text.toUpperCase()` | Flutter has no text transform. |
| `<TextInput>` | `EditableText` (no Material decoration) | `TextField` adds a decoration box and a 48 dp height; put the field in your own pill and label it for the frame check. |
| Text does not scale past the system font scale unless `allowFontScaling={false}` | `MediaQuery.textScalerOf(context).scale(size)`, then `noScaling` | |

## Loading the metrics

The channel answers asynchronously, text needs the answer synchronously. The sample asks for every `Type` style before `runApp`
(`RNMetrics.preload`) and falls back to the natural line plus a rebuild when a style it did not preload shows up. A screen
that appears before the answer is one frame of wrong layout, which a proof capture (three identical frames) never sees.

## What this does not fix

Flutter draws glyphs with its own rasteriser and hinting, Android's views with the platform's. Text edges can differ by an
anti-aliased pixel even when the boxes are identical. The ink score shows that as a residual; see the proof.
