# Layout rules: React Native (Yoga) to Flutter

Evidence: the Streakly Flutter port ([source](../../../examples/streakly-flutter/lib), [MAPPING.md](../../../examples/streakly-flutter/MAPPING.md)),
its proof run ([proof](../proof/README.md)), and the upstream docs linked per row.

Both are flexbox-like and both lay out in density-independent units, so most of a screen carries over directly. The
traps are the defaults, and what each engine does with fractions.

## Boxes and flex

| React Native | Flutter | Why / trap |
|---|---|---|
| `View` (column by default) | `Column` with `crossAxisAlignment: CrossAxisAlignment.stretch` | Yoga's default `alignItems` is `stretch`; Flutter's `Column` default is `center`. Without `stretch`, text boxes shrink to their text and centre, and the frame check reports `OFF` on x. [RN flexbox](https://reactnative.dev/docs/flexbox), [Flutter Column](https://api.flutter.dev/flutter/widgets/Column-class.html). |
| `flexDirection: 'row'` | `Row` | Same trap on the vertical axis: pass `crossAxisAlignment` explicitly (`center` when RN says `alignItems: 'center'`). |
| `flex: 1` | `Expanded` | `flex: 1` in RN is grow 1, shrink 1, basis 0, so `Expanded` (tight) is right. A child with `flexGrow` that may stay smaller is `Flexible(fit: FlexFit.loose)`. |
| `justifyContent: 'space-between'` | `mainAxisAlignment: MainAxisAlignment.spaceBetween` | Same. |
| `gap` | `SizedBox` between children (the sample's `gap()` helper), or `spacing:` on `Row` / `Column` in current Flutter | One helper keeps the numbers equal to the RN tokens. |
| `padding`, `paddingHorizontal` | `Padding(EdgeInsets...)` | Same. |
| `margin` | `Padding` around the widget | Flutter widgets have no margin; `Container.margin` is a `Padding` too. |
| `width` / `height` | `SizedBox`, or `Container(width:, height:)` | A `SizedBox` inside a `Row` is not enough when the parent gives loose constraints: Flutter passes constraints down, sizes up ([docs](https://docs.flutter.dev/ui/layout/constraints)). |
| `minWidth` / `maxWidth` | `ConstrainedBox` | The page's `maxWidth: 800` is `ConstrainedBox` inside `Align(topCenter)`. |
| `width: '50%'` | `FractionallySizedBox`, or `LayoutBuilder` | |
| `position: 'absolute'` | `Stack` + `Positioned` | The parent must be a `Stack`; `Positioned` offsets are from the Stack's box. |
| `overflow: 'hidden'` + `borderRadius` | `ClipRRect` (or `clipBehavior` on `Container`) | A `BoxDecoration` radius does not clip children. |
| `borderRadius: 999` | `BoxDecoration(shape: BoxShape.circle)` or `BorderRadius.circular(height / 2)` | |
| `borderWidth` | `Border.all(width:)` in `BoxDecoration` | Both draw the border inside the box. |
| `opacity` | `Opacity` | Allocates a layer: use `withValues(alpha:)` on the colour when only a fill fades. |
| `ScrollView` | `SingleChildScrollView` (content is not lazy) | `FlatList` is `ListView.builder`. `contentContainerStyle.padding` is the `padding` of the list. |
| Safe area (`SafeAreaView`, `useSafeAreaInsets`) | `SafeArea(bottom: false)` | The page scrolls under the navigation bar in RN; do not pad the bottom unless RN does. |
| `Pressable` | `GestureDetector(behavior: HitTestBehavior.opaque)` | Material buttons add a 48 dp minimum tap size and ink effects that RN does not have: use them only where RN uses a Material look. |

## Pixel grid

React Native snaps every absolute edge to whole device pixels. Flutter paints at fractional positions and lets the
rasteriser anti-alias the edge, so the same dp values give edges that differ by one anti-aliased pixel row at
fractional densities (2.8125 px per dp on the test phone). The frame check cannot see this; the ink match does
(see the numbers in [`proof/README.md`](../proof/README.md)). Rounding sizes to whole pixels in code is possible
but was not enough on its own in the sample; do not calibrate until text boxes are right.

## Accessibility labels (what the frame check reads)

| React Native | Flutter | Why / trap |
|---|---|---|
| `accessibilityLabel` on a `Pressable` | `Semantics(container: true, label: ...)` around the `GestureDetector`, children left alone | An RN `Pressable` is one element whose label joins its child texts with ", ", and its child texts are listed too (each `Txt` is its own semantics leaf); the sample's `tap(label: ...)` does the same. [Flutter accessibility](https://docs.flutter.dev/ui/accessibility-and-localization/accessibility). |
| Plain `Text` | `Text` | Becomes a semantics node with its string as label. |
| `TextInput` placeholder | `Semantics(textField: true, label: value or placeholder)` | RN labels the field with its placeholder until it has a value. |
| (nothing: the tree is always there) | `SemanticsBinding.instance.ensureSemantics()` in `main()` | Flutter builds the tree only when an accessibility client is connected; `uiautomator dump` alone does not always turn it on. |

## Controls that look different

RN's Android `Switch` is an AppCompat `SwitchCompat`. Flutter has no widget with that shape, so the sample draws it
(`RNSwitch` in [`ui.dart`](../../../examples/streakly-flutter/lib/ui.dart)). Check the colours against an RN capture, not
against a spec: the off-state alpha compounds with the track drawable's own alpha.
