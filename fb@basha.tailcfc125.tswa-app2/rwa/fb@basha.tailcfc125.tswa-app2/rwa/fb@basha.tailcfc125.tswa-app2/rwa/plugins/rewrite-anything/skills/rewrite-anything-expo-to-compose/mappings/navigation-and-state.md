# Navigation, state and deep links

## Routes

| Original | Jetpack Compose | Note |
|---|---|---|
| expo-router `Stack` (`app/_layout.tsx`) | `NavHost` from Navigation Compose, one `composable(route)` per file | |
| `app/(tabs)/_layout.tsx` with `Tabs` | `NavigationBar` + one `NavHost` per tab (or one graph per tab) | |
| `app/habit/[id].tsx` | `composable("habit/{id}", arguments = listOf(navArgument("id") { type = NavType.StringType }))` | |
| `router.push('/settings')` | `nav.navigate("settings")` | |
| `router.back()` | `nav.popBackStack()` | |
| `router.dismissTo('/')` | `nav.popBackStack("today", inclusive = false)` | |
| `presentation: 'modal'` | a `dialog(route)` destination or `ModalBottomSheet` | |
| `presentation: 'transparentModal'` + custom slide | `enterTransition = slideInHorizontally(...) { it }`, previous page stays (`exitTransition = ExitTransition.None`) | The sample's pages slide over Home in 280 ms on one curve; the port uses the same duration and `CubicBezierEasing(0.2f, 0f, 0f, 1f)`. |
| React Navigation `linking.config.screens` | the same paths in `navDeepLink` or in the manifest intent filter | |

Keep the route paths identical to the original. `rwa parity` opens the native screen with
`am start -n <package>/<launcher activity> --es NativeAnyRoute <route>` (an intent extra, no
chooser, no verification prompt): read it in `MainActivity` with `snippets/NativeAnyRoute.kt`.
Also add the `VIEW` intent filter for the app scheme so real deep links keep working; set
`native.routeMode: "deeplink"` in the config to test them.

The original app is opened with `am start -a android.intent.action.VIEW -d <scheme>://<route> <package>`.
Naming the package skips the app chooser. Expo Router builds the stack from the path: a deep link to
`/habit/h1` keeps Home underneath, so back works. Do the same in the port (start on Home, then navigate).

## State

| Original | Jetpack Compose |
|---|---|
| React context + `useState` store (`HabitsProvider`) | a state holder class with `mutableStateOf` fields, created once in `MainActivity` (a `ViewModel` when you need process-death survival) |
| `useMemo` derived values | plain functions or `derivedStateOf`; port them 1:1 and keep the names |
| `expo-sqlite/kv-store`, AsyncStorage, MMKV | a JSON file in `filesDir`, DataStore, or Room for real relational data |
| `expo-notifications` | `NotificationManager` + `AlarmManager` / WorkManager |
| `expo-haptics` | `LocalHapticFeedback` |
| `Appearance.setColorScheme` | your own theme switch (`isSystemInDarkTheme()` as the default) |

Keep the stored JSON shape of the original when you can: the same seed fixture then feeds both
apps, and a later data migration is a file copy.

## Evidence

The Streakly port: [`examples/streakly-compose/app/src/main/kotlin/dev/nativeanything/streakly`](../../../examples/streakly-compose/app/src/main/kotlin/dev/nativeanything/streakly)
(`MainActivity.kt` for the routes and transitions, `Store.kt` for state, `Model.kt` for the ported logic).
