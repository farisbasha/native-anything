---
when: phase=port|fix, mode=app
level: should
check: review
evidence: examples/streakly-compose/parity/parity-report.v0.json
---
# React Native to Jetpack Compose: controls and screens

Switches, inputs, labels, pushed pages and system bars, measured on the Streakly sample.

## Controls

| id | React Native | Jetpack Compose | Why |
|---|---|---|---|
| controls.01 | `<Switch trackColor={{ true: tint }}>` | `AppCompat` `SwitchCompat` in `AndroidView` (`snippets/RNSwitch.kt`) | RN's Android switch is an AppCompat view. Track on = the tint, opaque; thumb on `#008275`, **measured** from the RN capture: the RN app draws it from its AppCompat accent (`material_deep_teal_500`, `#009688`, as shaded by the thumb drawable) and the same theme gave a white thumb here, so it is set explicitly (white thumb: Settings ink 99.5% -> 96.2%). The off state was never in a first viewport, so it is not measured. Needs an AppCompat theme on the app. |
| controls.02 | `<Pressable>` with child texts | `Modifier.clickable` plus `semantics { contentDescription = "<child texts joined with ', '>" }`, padding applied after the click target | RN exposes one element per Pressable whose label joins its child texts; the child texts stay separate elements too. Without the label the card, the segments, the settings rows and the icon cells were `MISS` frames. With the padding outside the click target the element was 8 dp smaller than RN's. |
| controls.03 | `<TextInput>` | `snippets/RNTextInput.kt` (a platform `EditText`) inside an `RNView` that has the height, padding and background and carries `contentDescription = value or placeholder` | RN's `ReactEditText` is a platform `EditText`; `BasicTextField` drew the glyph edges and the vertical offset a pixel differently (New habit 98.2 -> 98.6). RN's element is the padded field box labelled with the placeholder. |
| controls.04 | small touch targets (40 dp circles) | `LocalViewConfiguration` with `minimumTouchTargetSize = DpSize.Zero` | Compose reports small clickables at 48 dp (47.6 dp seen); RN reports the view's own bounds. |
| controls.05 | Pages kept mounted under a `transparentModal` | nothing to port; the checker drops them | The uiautomator dump of an RN page also lists the Home page below it (front-most page first). `rwa` drops nodes that an earlier full-screen sibling covers. Seen on react-native-screens only. |

## Screens and navigation

- Pushed pages are overlays with a custom header (round back button, centred title, right slot). Port the
  header as a composable; use `statusBarsPadding()` with `enableEdgeToEdge()`.
- System bars: the status bar (65 px) and the navigation bar (135 px) heights come from
  `dumpsys window` (`InsetsSource`), not from uiautomator: One UI keeps them out of the dump. `rwa` masks both.
- The status-bar demo mode did not change the clock or battery on One UI; the bar is masked in the diff.
