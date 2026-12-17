# Mappings and their evidence

Every mapping in this pack must point at evidence: a proof run, a sample port, or an upstream doc.
A mapping without evidence is a guess and does not belong here.

| Mapping | What it covers | Evidence |
|---|---|---|
| [layout-rules.md](layout-rules.md) | Yoga to Flutter boxes and flex, pixel grid, accessibility labels | Streakly Flutter proof runs: [proof](../proof/README.md), [MAPPING.md](../../../examples/streakly-flutter/MAPPING.md); [Flutter layout docs](https://docs.flutter.dev/ui/layout), [RN flexbox](https://reactnative.dev/docs/flexbox) |
| [pixel-snapping.md](pixel-snapping.md) | `RNView` / `RNText`: Yoga float layout and pixel rounding in Flutter | Yoga [`PixelGrid.cpp`](https://github.com/facebook/yoga/blob/main/yoga/algorithm/PixelGrid.cpp); [`rn_view.dart`](../snippets/rn_view.dart), its [tests](../../../examples/streakly-flutter/test/rn_view_test.dart); Streakly Flutter [proof](../proof/README.md) |
| [text-and-fonts.md](text-and-fonts.md) | Font size rounding, RN line boxes in Flutter, weights, emoji | Streakly Flutter port ([`ui.dart`](../../../examples/streakly-flutter/lib/ui.dart)) and its [proof](../proof/README.md) |
| [navigation-and-state.md](navigation-and-state.md) | expo-router / React Navigation to Navigator, state, deep links | Streakly port ([`main.dart`](../../../examples/streakly-flutter/lib/main.dart), [`store.dart`](../../../examples/streakly-flutter/lib/store.dart)); [Flutter navigation docs](https://docs.flutter.dev/ui/navigation) |
| [native-modules.md](native-modules.md) | Expo modules to Flutter plugins, platform channels | Streakly port ([`MainActivity.kt`](../snippets/MainActivity.kt)); [Flutter platform channels](https://docs.flutter.dev/platform-integration/platform-channels) |
| [theming-and-assets.md](theming-and-assets.md) | Tokens, dark mode, fonts, images, icons | Streakly port ([`theme.dart`](../../../examples/streakly-flutter/lib/theme.dart)); [Flutter assets docs](https://docs.flutter.dev/ui/assets/assets-and-images) |
