# Layout rules: Flutter to React Native (Yoga)

Evidence: the same rules, measured the other way round, in [`expo-to-flutter/mappings/layout-rules.md`](../../expo-to-flutter/mappings/layout-rules.md)
(Streakly port), plus upstream docs per row. Not measured with a Flutter original yet.

| Flutter | React Native | Why / trap |
|---|---|---|
| `Column` / `Row` | `View` (column) / `View` with `flexDirection: 'row'` | Flutter's cross axis default is `center`; Yoga's is `stretch`. Read each `crossAxisAlignment` and set `alignItems` to match (`CrossAxisAlignment.center` is `alignItems: 'center'`). [Flutter Column](https://api.flutter.dev/flutter/widgets/Column-class.html), [RN flexbox](https://reactnative.dev/docs/flexbox). |
| `Expanded` | `flex: 1` | Tight fit, grow and shrink. `Flexible(fit: loose)` is `flexShrink: 1` without grow. |
| `Spacer` | `View` with `flex: 1` | |
| `SizedBox(width: 8)` between children | `gap: 8` on the parent | Or `marginLeft` on the next child when the gap is not uniform. |
| `Padding(EdgeInsets.fromLTRB(...))` | `padding*` | Same units (dp). |
| `Container(margin: ...)` | `margin*` | |
| `Container(decoration: BoxDecoration(...))` | `View` with `backgroundColor`, `borderRadius`, `borderWidth`, `borderColor` | `BoxShape.circle` is `borderRadius: width / 2`. Shadows: `boxShadow` in RN 0.76+ (new architecture), not `elevation`. |
| `ClipRRect`, `clipBehavior` | `overflow: 'hidden'` with `borderRadius` | |
| `Stack` + `Positioned` | parent `position: 'relative'`, child `position: 'absolute'` with `top/left/right/bottom` | `Stack(alignment:)` has no RN equivalent: compute the offsets or centre with `alignItems`/`justifyContent` on the parent. |
| `ConstrainedBox`, `SizedBox.expand` | `minWidth`, `maxWidth`, `width: '100%'` | Flutter passes constraints down and sizes up; Yoga lays out with the parent's size known ([docs](https://docs.flutter.dev/ui/layout/constraints)). An unbounded Flutter axis (a `Column` in a `SingleChildScrollView`) has no RN equivalent: it is a `ScrollView`'s content container. |
| `SingleChildScrollView`, `ListView` | `ScrollView`, `FlatList` | `ListView.builder` is `FlatList`; `shrinkWrap` lists are usually a `ScrollView`. |
| `Align`, `Center` | `alignSelf`, or the parent's `alignItems` / `justifyContent` | |
| `FractionallySizedBox` | `width: '50%'` | |
| `Opacity` | `opacity` | |
| `SafeArea` | `react-native-safe-area-context` `useSafeAreaInsets` | Edge-to-edge is the default on recent Android in both. |
| `GestureDetector`, `InkWell` | `Pressable` | Material `InkWell` ripple is `android_ripple` on `Pressable`. |
| Material `Switch`, `Checkbox`, `TextField` | `Switch`, `Pressable`-based checkbox, `TextInput` | Material 3 draws different shapes from the RN controls. If the port should look like the Flutter original, draw the control like the original. |

## Pixel grid

Flutter paints at fractional positions; React Native snaps edges to whole pixels. A pixel check between the two is
expected to show one anti-aliased row of difference on many edges at fractional densities. See
[`expo-to-flutter/proof`](../../expo-to-flutter/proof/README.md) for the measured size of that effect.

## Accessibility labels (what the frame check reads)

| Flutter | React Native | Why / trap |
|---|---|---|
| `Semantics(label: 'x', container: true)` | `accessibilityLabel` on a `Pressable` (or `accessible` view) | RN exposes a `Pressable` as one element whose label joins its child texts with ", " unless you set a label. |
| `Text('x')` | `Text` | Both expose the string. |
| `semanticsLabel` on `Text` | `accessibilityLabel` | |
