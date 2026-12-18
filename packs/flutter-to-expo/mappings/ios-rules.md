# Rules for iOS (Flutter original, Expo port)

Rules for porting a Flutter screen to Expo when the proof runs on the iOS simulator. Each rule comes from the Flutter, Skia or
React Native source at the pinned versions (Flutter 3.50.3 with its Skia `0e5d8d1`, React Native 0.88) or from the system font
file of the simulator runtime. None is a number read from a capture: a capture only tells whether a rule holds. The Streaks port
([`examples/streaks-expo`](../../../examples/streaks-expo)) applies them; hand nudges measured on the Android emulator are
Android-only and iOS has none. Building and capturing the original on iOS: [ios-original.md](ios-original.md).

## 1. Text: which SF Flutter draws

- `Typography.material2021(platform: iOS)` uses `blackCupertino`: `CupertinoSystemDisplay` for display, headline and
  `titleLarge`, `CupertinoSystemText` for `titleMedium` and smaller (`material/typography.dart`).
- The engine registers `CupertinoSystemDisplay` as the system font created at 29 pt (`txt/platform_mac.mm`,
  `kSFProDisplayBreakPoint`); `CupertinoSystemText` is not registered and falls back to the default family (the 14 pt system font).
- Skia copies a CoreText font for every size with a FIXED optical size (the base font's) and with tracking off
  (`SkCTFontCreateExactCopy`: `NSCTFontOpticalSizeAttribute`, `NSCTFontUnscaledTrackingAttribute = 0`). React Native's
  `systemFontOfSize:` text gets the optical size of its own point size and SF's size-dependent tracking from the `trak` table.
- React Native turns any `letterSpacing` into `NSKernAttributeName` (`RCTAttributedTextUtils.mm`). Measured with CoreText on macOS's
  SF: a non-zero kern ADDS to the tracking (width grows by exactly kern × characters, pair kerning kept), and a kern of exactly 0 turns
  pair kerning off. **Rule:** letterSpacing = Flutter's letterSpacing − the tracking at that size (track 0 of `trak`, linear between
  sizes, units / 2048 × size), never exactly 0 (`flutterSpacing` in `src/type.tsx`).
- **Optical size.** Skia's copy takes the base font's optical-size attribute, or the base font's size when that attribute is not a
  number (`SkCTFontCreateExactCopy.cpp`); the system font reports `auto`, so the Display face is drawn at opsz 29 at every size.
  React Native 0.88 documents `fontVariationSettings` on Text ("`opsz` for optical size", reactnative.dev text-style-props) and applies
  it on iOS as `kCTFontVariationAttribute` on the resolved font, the system font included (`RCTFontUtils.mm`). **Rule:** the Display
  roles (headline styles and `titleLarge`) get `fontVariationSettings: "'opsz' 29"`, plus Flutter's `wght` for a non-regular weight
  (the engine's `MatchSystemUIFont` registers w800 as 780 and w900 as 810; `displayFace` in `src/type.tsx`). Text roles need nothing:
  they are 11 to 16 pt and SF's opsz axis starts at 17 (`fvar` of `SFUI.ttf`, iOS 26.5: opsz 17 to 96, default 28), so both sides clamp
  to 17. Platform probe `examples/streaks-expo/probe/opsz` (CoreText on macOS's SF, the same axes): at 24 pt the variation moves React
  Native's font to opsz 29, and with Flutter's `wght` its advances equal Skia's copy plus exactly the `trak` tracking that
  `flutterSpacing` removes.

## 1b. Platform-adaptive widgets
- `NavigationBar` wraps its destinations in `SafeArea`: 68 dp plus the bottom inset (on iOS, the home indicator's 34 pt).
- `BackButtonIcon` is `arrow_back_ios_new_rounded` on iOS (`material/action_buttons.dart`).
- `showModalBottomSheet(useSafeArea: true, isScrollControlled: true)`: the sheet stays below the top safe area. A padding of
  `20 + viewInsets.bottom` puts the sheet's own colour behind the keyboard, and the form scrolls inside what is left.

## 1c. Semantics that the frame check reads

- A checked or toggled node outside a mutually exclusive group is a `FlutterSwitchSemanticsObject` on iOS (`accessibility_bridge.mm`,
  `SemanticsObject.mm`): a `UISwitch`'s traits, and the value `1` or `0`. So `Semantics(checked: ...)` (the Streaks `CheckCircle`)
  ports to `role="switch"` with `accessibilityState={{ checked, disabled }}`, which React Native 0.88 reports with the same traits
  and value (`RCTViewComponentView.mm`, `accessibilityValue`). Android keeps its own mapping.
- A node with children is a container on iOS: its first element is the node itself (its label, at its frame), then each child
  (`SemanticsObjectContainer`, `accessibilityElementAtIndex`). A Flutter `Card` or `InkWell` whose merged label holds text AND an
  actionable child (the week's check circles, a habit tile's `CheckCircle`) therefore exposes both. An `accessible` React Native view
  hides its children, so the port keeps the container not accessible, puts the label on a first element that fills it (`A11yLabel`,
  with the button role and the tap for an `InkWell`), and marks the merged texts `accessible={false}`.

## 2. Strikethrough

SkParagraph draws `TextDecoration.lineThrough` as a bar whose TOP edge is `baseline - yStrikeoutPosition` and whose height is
`yStrikeoutSize`, both read from the font's raw OS/2 table (`Decorations.cpp`, `SkScalerContext_mac_ct.cpp`; CoreText has no
strikeout metrics). The raw table of a variable font is its default instance, so the bar does not follow weight or optical size.
`SFUI.ttf` of the iOS 26.5 runtime: 620 and 120 of 2048 units (`scripts/ios-font-metrics.py`, printed by every iOS proof run into
`system-font-metrics.txt`). The baseline is Flutter's even-leading one, `(box - (ascent + descent)) / 2 + ascent`; the port takes
ascent and descent from React Native's `onTextLayout`. React Native's own `line-through` is TextKit's (another position and
thickness), so the port draws the bar as a `View`.

## 3. Elevation shadows

Impeller's `drawShadow` (`impeller/display_list/dl_dispatcher.cc`) draws one gaussian of the shape: shadow colour × 0.25 alpha, moved down
by `dpr × elevation`, kernel radius `dpr × elevation` (`kLightRadius` is the integer 800 / 600 = 1), sigma = radius / √3 + 0.5
(`geometry/sigma.h`). A platform probe (`examples/streaks-expo/probe/shadow`: elevations 2, 6 and 12 on the iPhone 16 simulator, the
same with and without the route hook) measured alpha 0.25, offset = elevation pt, sigma = elevation / √3 + 0.5 pt (1.6, 4.0, 7.4), so
it behaves as dpr = 1 (`Canvas::drawShadow` falls back to 1 without metrics for view 0). React Native's iOS `boxShadow` blurs with
`shadowRadius = blurRadius / 2` (`RCTBoxShadow.mm`): `offsetY = elevation`, `blurRadius = 2 × sigma`, `rgba(0, 0, 0, 0.25)`.

## 4. Material geometry that does not depend on the platform

Ported from the widget source instead of a capture (the earlier Android numbers came from the emulator capture):

- `ChoiceChip` with an avatar: content height `max(32 - 16, label line)`, avatar box = that square, label padding 8 on each side,
  chip padding 8, plus the 1 dp border inset that `Ink`'s `ShapeDecoration` adds on every side (selected or not). The selected avatar
  and checkmark sit under the selection scrim `Color(0x60191919)` (`chip.dart`).
- `SegmentedButton`: all segments as wide as the widest (`_calculateHorizontalChildSize`), 12 dp padding each side, the outer border
  inside, each divider a 1 dp line centred on the boundary (`strokeAlign: 0`).
- `Row` keeps `crossAxisAlignment: center` unless the source says otherwise: children shorter than the tallest are centred
  vertically, not stretched. In React Native the row needs `alignItems: 'center'` (the default there is `stretch`). Streaks: the
  three `StatTile`s on the habit screen, where one label wraps on iOS.
- React Native makes a text view whole pixels wider than its text (Yoga ceils a text node's width; iOS rounds a measured block up);
  where Flutter sizes a box by the exact text width, take the width from `onTextLayout` and give the surplus back.
