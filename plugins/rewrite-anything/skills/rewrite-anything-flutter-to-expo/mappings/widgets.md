# Widgets to components

Evidence: upstream docs per row ([Flutter widget catalog](https://docs.flutter.dev/ui/widgets), [React Native components](https://reactnative.dev/docs/components-and-apis), [Expo SDK](https://docs.expo.dev/versions/latest/)); the inverse direction is measured in the Streakly port ([`ui.dart`](../../../examples/streakly-flutter/lib/ui.dart)).

| Flutter widget | React Native / Expo | Notes |
|---|---|---|
| `Text`, `RichText` | `Text`, nested `Text` | Line boxes differ (`text-and-fonts.md`). `Text.rich` spans are nested `Text`. |
| `TextField`, `TextFormField` | `TextInput` | `controller` is `value` + `onChangeText`; `InputDecoration` has no RN equivalent: draw the border and label. |
| `Image.asset`, `Image.network` | `Image` / `expo-image` | `BoxFit.cover` is `resizeMode: 'cover'`. |
| `Icon` | `@expo/vector-icons` | Material icon names are the same in the Material set. |
| `ElevatedButton`, `TextButton`, `IconButton` | `Pressable` with your own styles | Material buttons have a 48 dp minimum tap size. |
| `AppBar`, `Scaffold` | expo-router `Stack` header, or your own header `View` | Match the header height and the status bar handling. |
| `BottomNavigationBar`, `NavigationBar` | expo-router `Tabs` | Material 3 `NavigationBar` has an indicator pill: restyle `tabBar`. |
| `Drawer` | `expo-router/drawer` | Needs `react-native-gesture-handler` and `react-native-reanimated`. |
| `ListView.builder` | `FlatList` | `itemExtent` is `getItemLayout`. |
| `GridView` | `FlatList` with `numColumns` | |
| `PageView` | horizontal `FlatList` with `pagingEnabled`, or `react-native-pager-view` | |
| `TabBar` + `TabBarView` | `react-native-tab-view` | |
| `Dialog`, `showModalBottomSheet`, `SnackBar` | `Modal`, a bottom sheet library, a toast library | Not part of RN core; pick one and note it in `MAPPING.md`. |
| `Form` | your form library (`react-hook-form`) | |
| `AnimatedContainer`, `TweenAnimationBuilder` | Reanimated `withTiming` | Same durations and curves; `Cubic(a, b, c, d)` is `Easing.bezier(a, b, c, d)`. |
| `Hero` | shared element transition (Reanimated) | Manual. |
| `CustomPaint` | `react-native-svg`, or `@shopify/react-native-skia` | Drawn: compare by pixels. |
| `FutureBuilder`, `StreamBuilder` | `useEffect` + state, or TanStack Query | |
