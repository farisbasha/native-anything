---
when: phase=port|fix, mode=app
level: should
check: review
evidence: examples/streakly-compose/MAPPING.md
---
# Native modules -> Android libraries

The modules the Streakly sample uses, with what the Compose port uses instead. `rwa inventory` lists
every module of your app (its table names SwiftUI equivalents today; read the Android column here
and extend it for modules the sample does not use).

| id | React Native / Expo package | Jetpack Compose / Android | Note |
|---|---|---|---|
| modules.01 | `expo-router` | Navigation Compose (`NavHost`) | `navigation-and-state.md` |
| modules.02 | `expo-sqlite` (kv-store) | a JSON file in `filesDir`; Room for relational data | keep the stored JSON shape, so one seed feeds both apps |
| modules.03 | `react-native-reanimated` (layout animations, `withTiming`) | `animate*AsState`, `AnimatedVisibility`, `tween` with the same duration and curve | stills are compared; animations are not part of the check |
| modules.04 | `react-native-gesture-handler` (pan, swipe) | `pointerInput`, `draggable`, `swipeable` | not ported in the sample |
| modules.05 | `react-native-safe-area-context` | `WindowInsets.statusBars` / `statusBarsPadding()` with `enableEdgeToEdge()` | RN adds `insets.top`; Compose draws behind the bars once edge-to-edge is on |
| modules.06 | `react-native-screens` | Navigation Compose back stack | |
| modules.07 | `expo-status-bar`, `expo-system-ui` | `enableEdgeToEdge()`, window background from the theme | |
| modules.08 | `expo-splash-screen` | the splash screen API (`androidx.core:core-splashscreen`) | not ported in the sample |
| modules.09 | `expo-haptics` | `LocalHapticFeedback` | not ported in the sample |
| modules.10 | `expo-notifications` | `NotificationManager`, `AlarmManager` or WorkManager | not ported in the sample |
| modules.11 | `expo-constants` (app name, version) | `BuildConfig`, `PackageManager` | the sample hard-codes the version string |
| modules.12 | `expo-linking` | the manifest intent filter and `Intent.data` | `snippets/RwaRoute.kt` |
| modules.13 | `expo-font`, `expo-image`, `expo-glass-effect` | system font (`FontFamily.Default`), Coil, none | the sample uses system fonts and emoji |
| modules.14 | `react-native-web`, `react-dom` | drop | web support only |

## Evidence

The Streakly port: [`examples/streakly-compose/MAPPING.md`](../../../examples/streakly-compose/MAPPING.md)
lists each package with its status in the port.
