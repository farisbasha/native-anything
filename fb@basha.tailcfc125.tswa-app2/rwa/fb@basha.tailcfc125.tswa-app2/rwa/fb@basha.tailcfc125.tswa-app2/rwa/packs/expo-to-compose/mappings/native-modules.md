# Native modules -> Android libraries

The modules the Streakly sample uses, with what the Compose port uses instead. `rwa inventory` lists
every module of your app (its table names SwiftUI equivalents today; read the Android column here
and extend it for modules the sample does not use).

| React Native / Expo package | Jetpack Compose / Android | Note |
|---|---|---|
| `expo-router` | Navigation Compose (`NavHost`) | `navigation-and-state.md` |
| `expo-sqlite` (kv-store) | a JSON file in `filesDir`; Room for relational data | keep the stored JSON shape, so one seed feeds both apps |
| `react-native-reanimated` (layout animations, `withTiming`) | `animate*AsState`, `AnimatedVisibility`, `tween` with the same duration and curve | stills are compared; animations are not part of the check |
| `react-native-gesture-handler` (pan, swipe) | `pointerInput`, `draggable`, `swipeable` | not ported in the sample |
| `react-native-safe-area-context` | `WindowInsets.statusBars` / `statusBarsPadding()` with `enableEdgeToEdge()` | RN adds `insets.top`; Compose draws behind the bars once edge-to-edge is on |
| `react-native-screens` | Navigation Compose back stack | |
| `expo-status-bar`, `expo-system-ui` | `enableEdgeToEdge()`, window background from the theme | |
| `expo-splash-screen` | the splash screen API (`androidx.core:core-splashscreen`) | not ported in the sample |
| `expo-haptics` | `LocalHapticFeedback` | not ported in the sample |
| `expo-notifications` | `NotificationManager`, `AlarmManager` or WorkManager | not ported in the sample |
| `expo-constants` (app name, version) | `BuildConfig`, `PackageManager` | the sample hard-codes the version string |
| `expo-linking` | the manifest intent filter and `Intent.data` | `snippets/NativeAnyRoute.kt` |
| `expo-font`, `expo-image`, `expo-glass-effect` | system font (`FontFamily.Default`), Coil, none | the sample uses system fonts and emoji |
| `react-native-web`, `react-dom` | drop | web support only |

## Evidence

The Streakly port: [`examples/streakly-compose/MAPPING.md`](../../../examples/streakly-compose/MAPPING.md)
lists each package with its status in the port.
