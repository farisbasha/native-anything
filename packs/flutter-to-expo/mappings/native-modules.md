# Flutter plugins and platform channels to Expo modules

Evidence: upstream docs (each Expo module's page on https://docs.expo.dev/versions/latest/ and the package on https://pub.dev/), and the module table the scanner uses (`src/modes/app/profiles/flutter/inventory/modules.ts`; this table is generated from it). The Streakly port shows the reverse for the one platform channel it needed ([`snippets/MainActivity.kt`](../../expo-to-flutter/snippets/MainActivity.kt)).

`rwa inventory <flutter-app>` lists each dependency of your app with this mapping and the screens that use it. A package that is not in the table is reported as `unmapped`: read its pub.dev page for an `android/` folder (a platform plugin) before you estimate it.

| pub.dev package | Expo / React Native counterpart | Effort | Notes |
|---|---|---|---|
| `cupertino_icons` | @expo/vector-icons | easy | Icon font: pick the matching glyph set. |
| `go_router` | expo-router | medium | Route tree to file tree: a GoRoute path becomes a file, ShellRoute a _layout. Redirects become layout guards. |
| `auto_route`, `beamer`, `routemaster`, `fluro` | expo-router | medium | Same idea as go_router; generated route classes have no equivalent, routes are files. |
| `provider`, `riverpod`, `flutter_riverpod`, `hooks_riverpod`, `get_it`, `signals`, `mobx`, `flutter_mobx` | React context / Zustand | medium | ChangeNotifier or Notifier becomes a store (Zustand) or context + hooks. Port the state shape first, then the widgets. |
| `bloc`, `flutter_bloc`, `hydrated_bloc`, `equatable` | Redux Toolkit / Zustand | medium | Events and states map to actions and a reducer; Cubit maps to a Zustand store. |
| `get` | expo-router + Zustand | hard | GetX bundles routing, state, DI and i18n: split it before porting. |
| `flutter_hooks` | React hooks | easy | useState/useEffect map nearly 1:1 (HookWidget to function component). |
| `http`, `dio`, `retrofit`, `chopper` | fetch / axios | easy | Plain HTTP: port interceptors and error mapping. |
| `graphql_flutter`, `graphql` | @apollo/client | medium | Queries carry over unchanged; the client cache config does not. |
| `shared_preferences`, `hive`, `hive_flutter`, `get_storage` | @react-native-async-storage/async-storage / expo-sqlite/kv-store | easy | Key-value store: keep the same keys and JSON shape if existing user data must survive. |
| `sqflite`, `drift`, `floor`, `isar`, `objectbox`, `sembast` | expo-sqlite (+ drizzle-orm) | hard | Schema and migrations must be identical; Isar/ObjectBox have no RN twin: export and re-import. |
| `path_provider`, `path` | expo-file-system | easy | Directories differ per platform: check where the data lives. |
| `firebase_core`, `firebase_auth`, `cloud_firestore`, `firebase_storage`, `firebase_messaging`, `firebase_analytics`, `firebase_crashlytics`, `firebase_remote_config` | @react-native-firebase/* | medium | Same Firebase project and config files; API names are close. Needs a development build, not Expo Go. |
| `supabase_flutter`, `supabase` | @supabase/supabase-js | easy | Same backend; swap storage adapter for sessions. |
| `connectivity_plus`, `internet_connection_checker` | @react-native-community/netinfo | easy | Event stream becomes a hook. |
| `camera`, `image_picker` | expo-camera / expo-image-picker | medium | Permissions flow differs; test on a device. |
| `geolocator`, `location` | expo-location | medium | Background location needs extra config and a development build. |
| `permission_handler` | expo-* permission hooks | easy | Each Expo module asks for its own permission; there is no single handler. |
| `url_launcher` | expo-linking / expo-web-browser | easy | Deep link schemes need declaring in app.json. |
| `flutter_local_notifications`, `awesome_notifications` | expo-notifications | hard | Channels, scheduling and tap handling differ in detail. Check each notification type on a device. |
| `local_auth` | expo-local-authentication | easy | Biometric prompt: same flow, different error codes. |
| `flutter_secure_storage` | expo-secure-store | easy | Keystore/Keychain backed on both; stored values do not migrate. |
| `share_plus` | expo-sharing / Share (react-native) | easy | Files vs text: expo-sharing for files, Share for text. |
| `package_info_plus`, `device_info_plus` | expo-application / expo-device | easy | Read-only info. |
| `vibration`, `haptic_feedback` | expo-haptics | easy | Patterns differ: use presets. |
| `wakelock_plus`, `wakelock` | expo-keep-awake | easy | One hook, no extra config. |
| `sensors_plus` | expo-sensors | easy | Streams become subscriptions. |
| `file_picker` | expo-document-picker | easy | Single or multiple pick. |
| `webview_flutter`, `flutter_inappwebview` | react-native-webview | medium | JavaScript channels become onMessage; cookies need care. |
| `video_player`, `chewie`, `better_player` | expo-video | medium | Controls are your own UI in both; fullscreen and PiP differ. |
| `audioplayers`, `just_audio`, `audio_session` | expo-audio | medium | Playlists and background audio need a development build. |
| `cached_network_image`, `flutter_cache_manager` | expo-image | easy | Disk cache is built in; placeholders map to blurhash/thumbhash. |
| `flutter_svg` | react-native-svg | easy | Static SVG assets: use react-native-svg-transformer. |
| `lottie` | lottie-react-native | easy | Same JSON files. |
| `rive` | rive-react-native | hard | Different runtime and state-machine API: check each animation. |
| `google_fonts` | @expo-google-fonts/* + expo-font | easy | Bundle the font files; runtime download is a different flow. |
| `flutter_animate`, `animations`, `simple_animations` | react-native-reanimated | medium | Implicit animations map to withTiming/withSpring; shared-axis transitions are manual. |
| `fl_chart`, `syncfusion_flutter_charts`, `charts_flutter`, `graphic` | react-native-svg + victory-native | hard | Charts are drawn, not composed: expect to redraw them and compare against screenshots. |
| `flame`, `flame_audio`, `forge2d` | no counterpart (react-native-skia or a game engine) | hard | A Flutter game engine: not a screen-by-screen port. Out of scope for this pack. |
| `flutter_map`, `google_maps_flutter`, `mapbox_maps_flutter` | react-native-maps / @rnmapbox/maps | hard | Camera, markers and clustering differ; tile styling does not carry over. |
| `flutter_slidable` | react-native-gesture-handler (Swipeable) | medium | Swipe actions are gesture code. |
| `reorderables`, `drag_and_drop_lists` | react-native-draggable-flatlist | medium | Drag handles and auto-scroll differ. |
| `pull_to_refresh`, `infinite_scroll_pagination` | FlatList refreshControl / onEndReached | easy | Built into FlatList. |
| `intl`, `easy_localization`, `flutter_i18n` | i18next / expo-localization | medium | ARB files to JSON; plural and gender rules need checking. |
| `timeago`, `jiffy`, `timezone` | date-fns / dayjs | easy | Format strings differ; compare outputs. |
| `uuid`, `collection`, `rxdart`, `async`, `meta`, `logger`, `freezed` | uuid / lodash / rxjs | easy | Plain Dart helpers. |
| `in_app_purchase`, `purchases_flutter` | react-native-iap / react-native-purchases | hard | Store receipts and entitlements: test in sandbox. |
| `google_mobile_ads` | react-native-google-mobile-ads | hard | Ad units carry over; mediation adapters need re-adding. |
| `workmanager`, `background_fetch`, `flutter_background_service` | expo-background-task / expo-task-manager | hard | OS rules for background work differ: expect behaviour changes. |

## A platform channel becomes an Expo module

A Flutter `MethodChannel` handler (Kotlin/Swift) plus its Dart wrapper becomes a local Expo module (`npx create-expo-module --local`): the same native code behind an `AsyncFunction`, typed in TypeScript.
Keep the channel's method names as the module's function names so the Dart call sites and the TS call sites read the same. `rwa inventory` lists every channel it finds, with the file. Upstream: [platform channels](https://docs.flutter.dev/platform-integration/platform-channels), [Expo modules](https://docs.expo.dev/modules/overview/).
