# Mappings and their evidence

Every mapping in this pack must point at evidence: a proof run, a sample port, or an upstream doc. This pack has no
proof run of its own yet (status: experimental, not measured on a Flutter original). Its evidence is the upstream docs,
the module table of the Flutter profile, and the measured port in the other direction.

| Mapping | What it covers | Evidence |
|---|---|---|
| [layout-rules.md](layout-rules.md) | Column / Row / Stack to Yoga, defaults, accessibility labels | [Flutter layout docs](https://docs.flutter.dev/ui/layout) and [RN flexbox](https://reactnative.dev/docs/flexbox); measured in reverse in the [Streakly Flutter port](../../../examples/streakly-flutter/MAPPING.md) |
| [widgets.md](widgets.md) | Widget to component table | [Flutter widget catalog](https://docs.flutter.dev/ui/widgets), [RN components](https://reactnative.dev/docs/components-and-apis); [`ui.dart`](../../../examples/streakly-flutter/lib/ui.dart) for the reverse |
| [text-and-fonts.md](text-and-fonts.md) | Font size rounding, line boxes, weights | Measured in reverse: [expo-to-flutter text rules](../../expo-to-flutter/mappings/text-and-fonts.md) and its [proof](../../expo-to-flutter/proof/README.md) |
| [navigation-and-state.md](navigation-and-state.md) | go_router / Navigator to expo-router, state | [Flutter navigation docs](https://docs.flutter.dev/ui/navigation), [expo-router docs](https://docs.expo.dev/router/introduction/); [`main.dart`](../../../examples/streakly-flutter/lib/main.dart) for the reverse |
| [native-modules.md](native-modules.md) | pub.dev plugins to Expo modules (generated from the profile table) | [Flutter profile module table](../../../src/modes/app/profiles/flutter/inventory/modules.ts) |
| [theming-and-assets.md](theming-and-assets.md) | ThemeData, fonts, assets | [Flutter theming docs](https://docs.flutter.dev/cookbook/design/themes), [Expo assets docs](https://docs.expo.dev/develop/user-interface/assets/) |
| [measured-on-emulator.md](measured-on-emulator.md) | Rules found by measuring the Streaks port on the emulator: system bar strip, text boxes, strikethrough, icons, labels | [`examples/streaks-expo`](../../../examples/streaks-expo) |
| [ios-rules.md](ios-rules.md) | iOS porting rules: which SF Flutter draws and at which optical size, strikethrough, Impeller elevation shadow, Material chip and segment geometry | Flutter 3.50.3, Skia `0e5d8d1` and React Native 0.88 sources (linked per rule); `scripts/ios-font-metrics.py` on the simulator runtime; [`examples/streaks-expo`](../../../examples/streaks-expo) |
| [ios-widgets.md](ios-widgets.md) | iOS widgets, `Row` alignment and the semantics the frame check reads (switch value, containers) | Flutter 3.50.3 engine and React Native 0.88 sources (linked per rule); [`examples/streaks-expo`](../../../examples/streaks-expo) |
| [ios-original.md](ios-original.md) | iOS capture: the Flutter original built for the simulator (route hook, debug build), the keyboard, the capture-mode caret, debug-only painting | Flutter 3.50.3 source (linked per rule); [`examples/streaks-expo`](../../../examples/streaks-expo) `PREREG-IOS.md` and its branch runs |
