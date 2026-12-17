# Theming, dark mode, fonts, images, icons

Evidence: upstream docs per row, and the measured reverse in [`expo-to-flutter/mappings/theming-and-assets.md`](../../expo-to-flutter/mappings/theming-and-assets.md).

| Flutter | Expo / React Native | Why / trap |
|---|---|---|
| `ThemeData`, `ColorScheme` | a token file (`theme.ts`) and a `useTheme()` hook | Copy the token names and hex values; read `ThemeData` defaults: Material 3 fills many colours from the seed (`ColorScheme.fromSeed`), so print the resolved colours from the Flutter app instead of guessing. [Flutter theming](https://docs.flutter.dev/cookbook/design/themes). |
| `MediaQuery.platformBrightnessOf` / `ThemeMode.system` | `useColorScheme()` | |
| `Color.withValues(alpha:)`, `withOpacity` | `rgba()` or an 8-digit hex | |
| `fonts:` in `pubspec.yaml` | `expo-font` `useFonts` / config plugin | |
| `assets/2.0x/` folders | `@2x` file suffix | Metro picks by density. [Expo assets](https://docs.expo.dev/develop/user-interface/assets/). |
| `flutter_svg` | `react-native-svg` | |
| Material `Icons.*` | `@expo/vector-icons/MaterialIcons` | Same names for the baseline set only. `*_rounded`, `*_outlined` and `*_sharp` are not in MaterialIcons: draw them from `@mui/icons-material` path data with `react-native-svg` (see `measured-on-emulator.md`). |
| `flutter_native_splash`, launcher icons | `app.json` splash and icon | Not compared by the proof. |
