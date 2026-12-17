# Theming, dark mode, fonts, images, icons

Evidence: the Streakly Flutter port ([`theme.dart`](../../../examples/streakly-flutter/lib/theme.dart)) unless a doc link is given.

| React Native / Expo | Flutter | Why / trap |
|---|---|---|
| Token file (`theme.ts`: colors, `Spacing`, `Type`) | A `theme.dart` with the same token names and hex values | Copy the names: `MAPPING.md` and review stay one-to-one. |
| `useColorScheme()` + token lookup | `MediaQuery.platformBrightnessOf(context)` or the platform dispatcher, then an `InheritedWidget` palette | The sample does not use `ThemeData`: Material themes add component styling that RN does not have, and the proof compares the drawn result. Use `ThemeData` only if you use Material widgets. |
| User override (System / Light / Dark) | a store value read before choosing the palette | Same JSON key in settings so the fixture matches. |
| `alpha` helpers (`#5B5BD614`) | `color.withValues(alpha: 0.14)` | `withOpacity` is deprecated in current Flutter; `withValues` keeps wide-gamut colours. |
| `fontFamily` with a bundled font | `fonts:` in `pubspec.yaml` and `TextStyle(fontFamily: ...)` | Declare each weight as its own `asset` entry with `weight:`; a missing weight is faked by the engine. [Flutter docs](https://docs.flutter.dev/cookbook/design/fonts). |
| System font (no `fontFamily`) | no `fontFamily` | Both use the device's default sans (Roboto, or the vendor font). Do not name `Roboto` in Flutter: on some devices it picks a different file than `Typeface.DEFAULT`. |
| `require('./logo.png')` with `@2x` files | `assets:` in `pubspec.yaml` with `assets/2.0x/` folders | Flutter picks the density folder itself. [Flutter docs](https://docs.flutter.dev/ui/assets/assets-and-images). |
| `@expo/vector-icons` | `Icon(IconData)` with the font, or `flutter_svg` | The sample uses text glyphs and emoji so no icon font is shipped. |
| Emoji in `Text` | Same string in `Text` | Both use the device's colour emoji font; line height grows the same way (`text-and-fonts.md`). |
| App icon, splash (`app.json`) | `flutter_launcher_icons`, `flutter_native_splash` | Not compared by the proof. |
