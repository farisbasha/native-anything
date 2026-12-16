---
when: phase=port|fix, mode=app
level: should
check: review
evidence: examples/streakly-swiftui/parity/parity-report.v0.json
---
# React Native to SwiftUI: controls and screens

Switches, inputs, labels, pushed pages, safe areas and scroll views, measured on the Streakly sample.

## Controls

| id | React Native | SwiftUI | Why |
|---|---|---|---|
| controls.01 | `<Switch>` | `RNSwitch` (Toggle + offset x -2, y -10/3) **calibrated** | Same UISwitch (63 x 28) on both sides, but RN gives it a (width + 2) box and SwiftUI's Toggle draws 2 pt past its trailing edge and 10/3 pt lower. |
| controls.02 | `<TextInput style={{ paddingHorizontal }}>` | `RNTextInput` (UITextField with text insets) | The padded box is the field in RN. SwiftUI `TextField.padding()` reports only the inner box, so the element-frame check fails (d = 36 pt). |
| controls.03 | `<Pressable>` wrapping several texts | `.accessibilityElement(children: .ignore)` + `.accessibilityLabel(texts.joined(", "))` | RN exposes one element whose label joins the child texts in order (including glyphs like `✓` and letters). `children: .combine` leaves nested buttons out. |
| controls.04 | `accessibilityLabel="Settings"` on an icon button | `.accessibilityLabel("Settings")` | The frame check matches by label. |
| controls.05 | `PressableScale` press animation | `ButtonStyle` with `scaleEffect` | Not visible in a still capture; port it anyway. |

## Screens and navigation

- Pushed pages in the sample are `transparentModal` with a custom header (round back button,
  centred title, right slot). Port the header as a view and hide the navigation bar:
  `.toolbar(.hidden, for: .navigationBar)`.
- Safe area: RN pages add `insets.top + 8`; SwiftUI content already starts below the status bar,
  so `.padding(.top, 8)`.
- `ScrollView` indicators: hide them (`.scrollIndicators(.hidden)`) if the RN screen shows none
  at rest; the capture waits for a settled frame.
