# Expo modules and platform channels

`rwa inventory` lists the modules of an RN app with SwiftUI counterparts; this file is the Flutter side. The scanner for
Flutter apps has the opposite table (`src/modes/app/profiles/flutter/inventory/modules.ts`).

Evidence: upstream docs (linked per row) and the Streakly port, which needs no plugin: it replaces
`expo-sqlite/kv-store` with a JSON file and reads the file path over a platform channel.

| Expo / RN module | Flutter | Effort | Notes |
|---|---|---|---|
| `expo-router`, `@react-navigation/*` | SDK `Navigator`, or `go_router` | medium | See `navigation-and-state.md`. |
| `expo-sqlite` | `sqflite` or `drift` | hard | The schema and migrations must be identical. [drift docs](https://drift.simonbinder.eu/). |
| `expo-sqlite/kv-store`, `AsyncStorage` | `shared_preferences`, or a JSON file | easy | Check where the data lives before promising user data survives. |
| `expo-notifications` | `flutter_local_notifications` (+ `firebase_messaging` for push) | hard | Channels, exact alarms and tap handling differ: test every notification type on a device. |
| `expo-haptics` | `HapticFeedback` (SDK, `flutter/services.dart`) | easy | Presets only. |
| `expo-secure-store` | `flutter_secure_storage` | easy | Stored values do not migrate. |
| `expo-camera`, `expo-image-picker` | `camera`, `image_picker` | medium | Permissions flow differs. |
| `expo-location` | `geolocator` | medium | Background location needs extra setup. |
| `expo-linking`, `expo-web-browser` | `url_launcher` | easy | Declare the scheme in the manifest. |
| `expo-file-system` | `dart:io` + `path_provider` | easy | Directories differ per platform. |
| `expo-font`, `@expo-google-fonts/*` | `fonts:` in `pubspec.yaml`, or `google_fonts` | easy | Bundle the files; see `theming-and-assets.md`. |
| `expo-image` | `Image.network` / `cached_network_image` | easy | Blurhash placeholders need `flutter_blurhash`. |
| `react-native-reanimated` | implicit animations, `AnimationController` | medium | Shared element transitions are manual (`Hero`). |
| `react-native-gesture-handler` | `GestureDetector`, `Dismissible`, `flutter_slidable` | medium | Swipe actions are gesture code. |
| `react-native-svg` | `flutter_svg` | easy | Static assets only. |
| `react-native-maps` | `google_maps_flutter` / `flutter_map` | hard | Camera, markers and clustering differ. |
| `react-native-webview` | `webview_flutter` | medium | `onMessage` becomes a JavaScript channel. |
| `expo-splash-screen`, `expo-system-ui` | `flutter_native_splash`, `SystemChrome` | easy | Not compared by the proof (system bars are masked). |

## Writing a native module in Flutter (platform channel)

An Expo module (Swift/Kotlin plus a JS API) becomes a `MethodChannel` handler in `MainActivity.kt` and a Dart wrapper.
The two the sample uses are in [`snippets/MainActivity.kt`](../snippets/MainActivity.kt): `metrics` (Android's own text
line box) and `filesDir`. Rules: one channel name per feature (`<org>/<feature>`), values the standard message codec
knows (numbers, strings, lists, maps), never block the platform thread, and keep the Dart side typed.
Upstream: [platform channels](https://docs.flutter.dev/platform-integration/platform-channels),
[Expo modules overview](https://docs.expo.dev/modules/overview/).
