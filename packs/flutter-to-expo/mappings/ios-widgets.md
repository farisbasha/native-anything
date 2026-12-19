# iOS widgets, layout and semantics (Flutter original, Expo port)

Rules for the parts of a Flutter screen that are not text, when the proof runs on the iOS simulator. Each comes from the Flutter or
React Native source at the pinned versions (Flutter 3.50.3, React Native 0.88). Text, shadows and Material geometry:
[ios-rules.md](ios-rules.md).

## 1. Platform-adaptive widgets
- `NavigationBar` wraps its destinations in `SafeArea`: 68 dp plus the bottom inset (on iOS, the home indicator's 34 pt).
- `BackButtonIcon` is `arrow_back_ios_new_rounded` on iOS (`material/action_buttons.dart`).
- `showModalBottomSheet(useSafeArea: true, isScrollControlled: true)`: the sheet stays below the top safe area. A padding of
  `20 + viewInsets.bottom` puts the sheet's own colour behind the keyboard, and the form scrolls inside what is left.

## 2. Row alignment

- `Row` keeps `crossAxisAlignment: center` unless the source says otherwise: children shorter than the tallest are centred
  vertically, not stretched. In React Native the row needs `alignItems: 'center'` (the default there is `stretch`). Streaks: the
  three `StatTile`s on the habit screen, where one label wraps on iOS.

## 3. Semantics that the frame check reads

- A checked or toggled node outside a mutually exclusive group is a `FlutterSwitchSemanticsObject` on iOS (`accessibility_bridge.mm`,
  `SemanticsObject.mm`): a `UISwitch`'s traits, and the value `1` or `0`. So `Semantics(checked: ...)` (the Streaks `CheckCircle`)
  ports to `role="switch"` with `accessibilityState={{ checked, disabled }}`, which React Native 0.88 reports with the same traits
  and value (`RCTViewComponentView.mm`, `accessibilityValue`). Android keeps its own mapping.
- A node with children is a container on iOS: its first element is the node itself (its label, at its frame), then each child
  (`SemanticsObjectContainer`, `accessibilityElementAtIndex`). A Flutter `Card` or `InkWell` whose merged label holds text AND an
  actionable child (the week's check circles, a habit tile's `CheckCircle`) therefore exposes both. An `accessible` React Native view
  hides its children, so the port keeps the container not accessible, puts the label on a first element that fills it (`A11yLabel`,
  with the button role and the tap for an `InkWell`), and marks the merged texts `accessible={false}`.
- `TextField` with an `InputDecorator`: one node whose frame is the decorator (the 56 pt outlined box) and whose label merges the
  floating label and the hint. The port's `TextInput` covers that box (padding keeps the text in place) and the floating label is
  not its own element on iOS.
- **Known difference, not portable:** Flutter clips every semantics rect to its scroll viewport and hides nodes clipped away
  (`_SemanticsGeometry` in `rendering/object.dart`; hidden nodes are skipped in `SemanticsObject.mm`). A tile cut by the navigation
  bar or a field under the keyboard is reported clipped. UIKit reports a view's full frame, and React Native has no idiomatic way to
  clip it, so such elements stay off by the clipped height in the frame check.

