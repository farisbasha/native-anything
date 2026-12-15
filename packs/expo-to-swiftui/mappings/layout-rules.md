# React Native -> SwiftUI layout rules

Each rule comes from a parity run (step-0 gate, or the Streakly sample in
`examples/streakly-swiftui`). Measured with RN 0.88 / Expo SDK 58 on the iOS 26.4 simulator.
Re-check calibrated numbers (marked **calibrated**) on other versions with `rwa parity`.

## Box model

| React Native | SwiftUI | Why |
|---|---|---|
| Children stretch by default (`alignItems: 'stretch'`) | `.frame(maxWidth: .infinity, alignment: .leading)` on the child (`rnStretch()`) | SwiftUI sizes to content. A header text that RN stretches changes how siblings lay out. |
| `flex: 1` in a row | `.frame(maxWidth: .infinity)` | |
| `gap: 8` | `HStack(spacing: 8)` / `VStack(spacing: 8)` | `Spacer()` adds its own minimum length: use `Spacer(minLength: 0)`. |
| `justifyContent: 'space-between'` (spread) | `Spacer(minLength: 0)` between items | |
| `flexWrap: 'wrap'` + `gap` | a small `Layout` (see `FlowGrid` in the sample) | `LazyVGrid` columns do not wrap the same way. |
| `padding: 18` on a card | `.padding(18)` before `.background` | |
| `borderRadius: 28` + `borderCurve: 'continuous'` | `RoundedRectangle(cornerRadius: 28, style: .continuous)` | |
| `borderWidth: 2` | `.overlay(Circle().strokeBorder(color, lineWidth: 2))` | RN borders are inside the box: `strokeBorder`, not `stroke`. |
| `minWidth: 40` on an empty slot | `ZStack(alignment: .trailing) { Color.clear.frame(width: 40, height: 0); content }` | `EmptyView().frame(minWidth: 40)` collapses to zero and drops the HStack spacing too: the centred title moved 9 pt. |
| Computed sizes (`height: 120 * pct`) | `rnRound(...)` | Yoga snaps layout to the pixel grid (1/3 pt). An unrounded bar edge anti-aliases differently. |
| `opacity: 0.6` on a view with children | `.compositingGroup().opacity(0.6)` | RN opacity is layer (group) opacity. SwiftUI fades each child, so overlapping fill + border show a ring. |

## Text

| React Native | SwiftUI | Why |
|---|---|---|
| `fontWeight: '800'` / `'700'` / `'600'` / `'500'` | `.heavy` / `.bold` / `.semibold` / `.medium` | |
| `fontVariant: ['tabular-nums']` | `.monospacedDigit()` | |
| `letterSpacing: 0.5` | `Text.kerning(0.5)` set once | A later `.kerning` on a `Text` that already has one does not override it: pass the value into your text-style helper. |
| `textTransform: 'uppercase'` | `.uppercased()` on the string | |
| Multi-line paragraph | `RNText` (TextKit, `lineBreakStrategy = []`) | SwiftUI `Text` avoids one-word last lines, RN does not: different wraps. Biggest diff in the gate (ink 91.7% -> 97.8%). |
| `lineHeight: N` | `RNText(..., lineHeight: N)` | RN sets min = max line height N and lifts the baseline by (N - font.lineHeight) / 2 when N is larger. `RNText` builds the same attributed string (RN: `RCTApplyBaselineOffset`, `RCTAttributedTextUtils.mm`). |
| Glyph buttons (`‹`, `⚙︎`, `+`, `✓`) with `lineHeight` | `RNText(..., lineHeight:)` + `.fixedSize()` | With `.frame(height:)` centring, the back chevron sat 2 pt low on every page. |
| Emoji 22 pt centred in a 44 pt circle | `.rnEmojiOffset()` (x -1/3 pt) **calibrated** | RN draws it one pixel further left. Without it the icon grid scored 94.9% ink; with it 99.8%. Not needed for 23 pt or 42 pt bubble emoji (made those worse). |
| Any `<Text>`, emoji included | `RNText` draws with `NSTextStorage` + `NSLayoutManager` (`usesFontLeading = false`) + `NSTextContainer` (`lineFragmentPadding = 0`), not `UILabel` | RN draws text in `RCTParagraphComponentView.drawRect` (`React/Fabric/Mounting/ComponentViews/Text/RCTParagraphComponentView.mm`), which calls `-[RCTTextLayoutManager drawAttributedString:...]` (`ReactCommon/react/renderer/textlayoutmanager/platform/ios/.../RCTTextLayoutManager.mm`): container and manager are built in `_textStorageAndLayoutManagerWithAttributesString:` (`lineFragmentPadding = 0`, `usesFontLeading = NO`, clipping unless `numberOfLines` is set), then `drawBackgroundForGlyphRange:` and `drawGlyphsForGlyphRange:` at the frame origin. A `UILabel` draws through a different path: one emoji (the books in the Today row) landed one device pixel off on iOS 26.5. Checked against the sample's react-native 0.88 sources. |
| Text measured height | rounded up to 1/3 pt (`rnCeil`, built into `RNText`) | RN ceils text boxes to the pixel grid. Rounding the width too made no difference in the sample. |

## Controls

| React Native | SwiftUI | Why |
|---|---|---|
| `<Switch>` | `RNSwitch` (Toggle + offset x -2, y -10/3) **calibrated** | Same UISwitch (63 x 28) on both sides, but RN gives it a (width + 2) box and SwiftUI's Toggle draws 2 pt past its trailing edge and 10/3 pt lower. |
| `<TextInput style={{ paddingHorizontal }}>` | `RNTextInput` (UITextField with text insets) | The padded box is the field in RN. SwiftUI `TextField.padding()` reports only the inner box, so the element-frame check fails (d = 36 pt). |
| `<Pressable>` wrapping several texts | `.accessibilityElement(children: .ignore)` + `.accessibilityLabel(texts.joined(", "))` | RN exposes one element whose label joins the child texts in order (including glyphs like `✓` and letters). `children: .combine` leaves nested buttons out. |
| `accessibilityLabel="Settings"` on an icon button | `.accessibilityLabel("Settings")` | The frame check matches by label. |
| `PressableScale` press animation | `ButtonStyle` with `scaleEffect` | Not visible in a still capture; port it anyway. |

## Screens and navigation

- Pushed pages in the sample are `transparentModal` with a custom header (round back button,
  centred title, right slot). Port the header as a view and hide the navigation bar:
  `.toolbar(.hidden, for: .navigationBar)`.
- Safe area: RN pages add `insets.top + 8`; SwiftUI content already starts below the status bar,
  so `.padding(.top, 8)`.
- `ScrollView` indicators: hide them (`.scrollIndicators(.hidden)`) if the RN screen shows none
  at rest; the capture waits for a settled frame.

## Checklist before the first parity run

- Theme tokens ported with the same names and exact hex values.
- Every `Txt` variant maps to size + weight + tabular + kerning.
- Fixture seeded on both sides; dates come from the same clock.
- Accessibility labels mirror RN (`accessibilityLabel` props, and Pressable label joins).
