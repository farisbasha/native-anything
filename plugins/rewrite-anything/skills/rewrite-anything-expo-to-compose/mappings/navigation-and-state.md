---
when: phase=port|fix, mode=app, area=navigation|state
level: should
check: review
evidence: examples/streakly-compose/app/src/main/kotlin/dev/rewriteanything/streakly
---
# Navigation, state and deep links

## Routes

| id | Original | Jetpack Compose | Note |
|---|---|---|---|
| navigation.01 | expo-router `Stack` (`app/_layout.tsx`) | `NavHost` from Navigation Compose, one `composable(route)` per file | |
| navigation.02 | `app/(tabs)/_layout.tsx` with `Tabs` | `NavigationBar` + one `NavHost` per tab (or one graph per tab) | |
| navigation.03 | `app/habit/[id].tsx` | `composable("habit/{id}", arguments = listOf(navArgument("id") { type = NavType.StringType }))` | |
| navigation.04 | `router.push('/settings')` | `nav.navigate("settings")` | |
| navigation.05 | `router.back()` | `nav.popBackStack()` | |
| navigation.06 | `router.dismissTo('/')` | `nav.popBackStack("today", inclusive = false)` | |
| navigation.07 | `presentation: 'modal'` | a `dialog(route)` destination or `ModalBottomSheet` | |
| navigation.08 | `presentation: 'transparentModal'` + custom slide | `enterTransition = slideInHorizontally(...) { it }`, previous page stays (`exitTransition = ExitTransition.None`) | The sample's pages slide over Home in 280 ms on one curve; the port uses the same duration and `CubicBezierEasing(0.2f, 0f, 0f, 1f)`. |
| navigation.09 | React Navigation `linking.config.screens` | the same paths in `navDeepLink` or in the manifest intent filter | |

Keep the route paths identical to the original. `rwa parity` opens the native screen with
`am start -n <package>/<launcher activity> --es RwaRoute <route>` (an intent extra, no
chooser, no verification prompt): read it in `MainActivity` with `snippets/RwaRoute.kt`.
Also add the `VIEW` intent filter for the app scheme so real deep links keep working; set
`native.routeMode: "deeplink"` in the config to test them.

The original app is opened with `am start -a android.intent.action.VIEW -d <scheme>://<route> <package>`.
Naming the package skips the app chooser. Expo Router builds the stack from the path: a deep link to
`/habit/h1` keeps Home underneath, so back works. Do the same in the port (start on Home, then navigate).

## State

| id | Original | Jetpack Compose |
|---|---|---|
| state.01 | React context + `useState` store (`HabitsProvider`) | a state holder class with `mutableStateOf` fields, created once in `MainActivity` (a `ViewModel` when you need process-death survival) |
| state.02 | `useMemo` derived values | plain functions or `derivedStateOf`; port them 1:1 and keep the names |
| state.03 | `expo-sqlite/kv-store`, AsyncStorage, MMKV | a JSON file in `filesDir`, DataStore, or Room for real relational data |
| state.04 | `expo-notifications` | `NotificationManager` + `AlarmManager` / WorkManager |
| state.05 | `expo-haptics` | `LocalHapticFeedback` |
| state.06 | `Appearance.setColorScheme` | your own theme switch (`isSystemInDarkTheme()` as the default) |

Keep the stored JSON shape of the original when you can: the same seed fixture then feeds both
apps, and a later data migration is a file copy.

## Evidence

The Streakly port: [`examples/streakly-compose/app/src/main/kotlin/dev/rewriteanything/streakly`](../../../examples/streakly-compose/app/src/main/kotlin/dev/rewriteanything/streakly)
(`MainActivity.kt` for the routes and transitions, `Store.kt` for state, `Model.kt` for the ported logic).
