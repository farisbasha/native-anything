# Navigation, state and deep links

## Routes

| Original | SwiftUI |
|---|---|
| expo-router `Stack` (`app/_layout.tsx`) | `NavigationStack(path:)` with a `Route` enum and `.navigationDestination(for: Route.self)` |
| `app/(tabs)/_layout.tsx` with `Tabs` | `TabView`, one `NavigationStack` per tab |
| `app/habit/[id].tsx` | `case habit(String)` |
| `router.push('/settings')` | `router.path.append(.settings)` |
| `router.back()` | `router.path.removeLast()` |
| `router.dismissTo('/')` | `router.path = []` |
| `presentation: 'modal'` | `.sheet(item:)` |
| `presentation: 'transparentModal'` + custom slide | push with a hidden navigation bar and your own header view |
| React Navigation `linking.config.screens` | the same paths in `Route(path:)` |

Keep the route paths identical to the original. `rwa parity` opens the native screen with
`-NativeAnyRoute <route>` (a launch argument, read from `UserDefaults`), so there is no system
"Open in …?" prompt. Use `snippets/NativeAnyRoute.swift`. Also wire `.onOpenURL` so real deep
links keep working; set `native.routeMode: "deeplink"` in the config to test them.

The original app is opened with `simctl openurl <scheme>://<route>`. iOS asks "Open in …?" the
first time per scheme. `rwa` writes the answer into the simulator's preferences before it
boots the device, or, if it is already booted, accepts the prompt once through Maestro.

## State

| Original | SwiftUI |
|---|---|
| React context + `useState` store (`HabitsProvider`) | `@Observable final class HabitStore`, injected with `.environment(store)` |
| `useMemo` derived values | computed properties or plain functions (port them 1:1 and keep the names) |
| `expo-sqlite/kv-store`, AsyncStorage, MMKV | a `Codable` JSON file, `UserDefaults`, or SwiftData for real relational data |
| `expo-notifications` | `UserNotifications` (`UNUserNotificationCenter`) |
| `expo-haptics` | `.sensoryFeedback` / `UIImpactFeedbackGenerator` |
| `Appearance.setColorScheme` | `.preferredColorScheme` |

Keep the stored JSON shape of the original when you can: the same seed fixture then feeds both
apps, and a later data migration is a file copy.
