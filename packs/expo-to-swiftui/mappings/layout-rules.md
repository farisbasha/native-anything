---
when: phase=port|fix, mode=app
level: should
check: review
evidence: examples/streakly-swiftui/proof/proof-report.v0.json
---
# React Native -> SwiftUI layout rules

Each rule comes from a proof run (step-0 gate, or the Streakly sample in
`examples/streakly-swiftui`). Measured with RN 0.88 / Expo SDK 58 on the iOS 26.4 simulator.
Re-check calibrated numbers (marked **calibrated**) on other versions with `rwa prove`.

## Box model

| id | React Native | SwiftUI | Why |
|---|---|---|---|
| box.01 | Children stretch by default (`alignItems: 'stretch'`) | `.frame(maxWidth: .infinity, alignment: .leading)` on the child (`rnStretch()`) | SwiftUI sizes to content. A header text that RN stretches changes how siblings lay out. |
| box.02 | `flex: 1` in a row | `.frame(maxWidth: .infinity)` | |
| box.03 | `gap: 8` | `HStack(spacing: 8)` / `VStack(spacing: 8)` | `Spacer()` adds its own minimum length: use `Spacer(minLength: 0)`. |
| box.04 | `justifyContent: 'space-between'` (spread) | `Spacer(minLength: 0)` between items | |
| box.05 | `flexWrap: 'wrap'` + `gap` | a small `Layout` (see `FlowGrid` in the sample) | `LazyVGrid` columns do not wrap the same way. |
| box.06 | `padding: 18` on a card | `.padding(18)` before `.background` | |
| box.07 | `borderRadius: 28` + `borderCurve: 'continuous'` | `RoundedRectangle(cornerRadius: 28, style: .continuous)` | |
| box.08 | `borderWidth: 2` | `.overlay(Circle().strokeBorder(color, lineWidth: 2))` | RN borders are inside the box: `strokeBorder`, not `stroke`. |
| box.09 | `minWidth: 40` on an empty slot | `ZStack(alignment: .trailing) { Color.clear.frame(width: 40, height: 0); content }` | `EmptyView().frame(minWidth: 40)` collapses to zero and drops the HStack spacing too: the centred title moved 9 pt. |
| box.10 | Computed sizes (`height: 120 * pct`) | `rnRound(...)` | Yoga snaps layout to the pixel grid (1/3 pt). An unrounded bar edge anti-aliases differently. |
| box.11 | `opacity: 0.6` on a view with children | `.compositingGroup().opacity(0.6)` | RN opacity is layer (group) opacity. SwiftUI fades each child, so overlapping fill + border show a ring. |

## Text

| id | React Native | SwiftUI | Why |
|---|---|---|---|
| text.01 | `fontWeight: '800'` / `'700'` / `'600'` / `'500'` | `.heavy` / `.bold` / `.semibold` / `.medium` | |
| text.02 | `fontVariant: ['tabular-nums']` | `.monospacedDigit()` | |
| text.03 | `letterSpacing: 0.5` | `Text.kerning(0.5)` set once | A later `.kerning` on a `Text` that already has one does not override it: pass the value into your text-style helper. |
| text.04 | `textTransform: 'uppercase'` | `.uppercased()` on the string | |
| text.05 | Multi-line paragraph | `RNText` (TextKit, `lineBreakStrategy = []`) | SwiftUI `Text` avoids one-word last lines, RN does not: different wraps. Biggest diff in the gate (ink 91.7% -> 97.8%). |
| text.06 | `lineHeight: N` | `RNText(..., lineHeight: N)` | RN sets min = max line height N and lifts the baseline by (N - font.lineHeight) / 2 when N is larger. `RNText` builds the same attributed string (RN: `RCTApplyBaselineOffset`, `RCTAttributedTextUtils.mm`). |
| text.07 | Glyph buttons (`‹`, `⚙︎`, `+`, `✓`) with `lineHeight` | `RNText(..., lineHeight:)` + `.fixedSize()` | With `.frame(height:)` centring, the back chevron sat 2 pt low on every page. |
| text.08 | Emoji 22 pt centred in a 44 pt circle | `.rnEmojiOffset()` (x -1/3 pt) **calibrated** | RN draws it one pixel further left. Without it the icon grid scored 94.9% ink; with it 99.8%. Not needed for 23 pt or 42 pt bubble emoji (made those worse). |
| text.09 | Any `<Text>`, emoji included | `RNText` draws with `NSTextStorage` + `NSLayoutManager` (`usesFontLeading = false`) + `NSTextContainer` (`lineFragmentPadding = 0`), not `UILabel` | RN draws text in `RCTParagraphComponentView.drawRect` (`React/Fabric/Mounting/ComponentViews/Text/RCTParagraphComponentView.mm`), which calls `-[RCTTextLayoutManager drawAttributedString:...]` (`ReactCommon/react/renderer/textlayoutmanager/platform/ios/.../RCTTextLayoutManager.mm`): container and manager are built in `_textStorageAndLayoutManagerWithAttributesString:` (`lineFragmentPadding = 0`, `usesFontLeading = NO`, clipping unless `numberOfLines` is set), then `drawBackgroundForGlyphRange:` and `drawGlyphsForGlyphRange:` at the frame origin. A `UILabel` draws through a different path: one emoji (the books in the Today row) landed one device pixel off on iOS 26.5. Checked against the sample's react-native 0.88 sources. |
| text.10 | Text measured height | rounded up to 1/3 pt (`rnCeil`, built into `RNText`) | RN ceils text boxes to the pixel grid. Rounding the width too made no difference in the sample. |
| text.11 | Text whose height is already a whole number of pixels, typically an explicit `lineHeight` (`lineHeight: 24` is 72 px at 3x) | make the text box one device pixel taller: `lineHeight: 24` gives 73 px, not 72 (one pixel per text block, not per line). Never pin it with `.frame(height: 24)`. The shipped `rnCeil` subtracts 0.001 and does **not** do this yet | RN adds 0.001 pt before it rounds up: `ceil((h + 0.001) * scale) / scale` (`internal_roundTextMeasurementToPixelGrid`, `ReactCommon/react/renderer/textlayoutmanager/TextMeasurementRounding.h`, react-native 0.88.1). Measured on the original: both chevron rows of Streakly Settings are 121 px where the styles add up to 120 ([evidence](../../../docs/trust/ink-consistency.md)). The arithmetic is from the source and the original's capture; a port with the change has not been proven yet. |

| box.12 | A filled circle button with a glyph and `shadow*` | put `.shadow` on the `Circle().fill` inside `.background`, not on the framed group | A `.shadow` on the whole button also casts the glyph's own shadow onto the fill: one 175 px² wrong-colour cluster on Driftnote Notes (hosted ink 99.90, status close). With the shadow on the circle only the cluster is gone |
