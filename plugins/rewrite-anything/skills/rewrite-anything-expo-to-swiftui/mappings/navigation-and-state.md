---
when: phase=port|fix, mode=app, area=navigation|state
level: should
check: review
evidence: examples/streakly-swiftui/Sources
---
# Navigation, state and deep links

## Routes

| id | Original | SwiftUI |
|---|---|---|
| navigation.01 | expo-router `Stack` (`app/_layout.tsx`) | `NavigationStack(path:)` with a `Route` enum and `.navigationDestination(for: Route.self)` |
| navigation.02 | `app/(tabs)/_layout.tsx` with `Tabs` | `TabView`, one `NavigationStack` per tab |
| navigation.03 | `app/habit/[id].tsx` | `case habit(String)` |
| navigation.04 | `router.push('/settings')` | `router.path.append(.settings)` |
| navigation.05 | `router.back()` | `router.path.removeLast()` |
| navigation.06 | `router.dismissTo('/')` | `router.path = []` |
| navigation.07 | `presentation: 'modal'` | `.sheet(item:)` |
| navigation.08 | `presentation: 'transparentModal'` + custom slide | push with a hidden navigation bar and your own header view |
| navigation.09 | React Navigation `linking.config.screens` | the same paths in `Route(path:)` |

Keep the route paths identical to the original. `rwa parity` opens the native screen with
`-RwaRoute <route>` (a launch argument, read from `UserDefaults`), so there is no system
"Open in …?" prompt. Use `snippets/RwaRoute.swift`. Also wire `.onOpenURL` so real deep
links keep working; set `native.routeMode: "deeplink"` in the config to test them.

The original app is opened with `simctl openurl <scheme>://<route>`. iOS asks "Open in …?" the
first time per scheme. `rwa` writes the answer into the simulator's preferences before it
boots the device, or, if it is already booted, accepts the prompt once through Maestro.

## State

| id | Original | SwiftUI |
|---|---|---|
| state.01 | React context + `useState` store (`HabitsProvider`) | `@Observable final class HabitStore`, injected with `.environment(store)` |
| state.02 | `useMemo` derived values | computed properties or plain functions (port them 1:1 and keep the names) |
| state.03 | `expo-sqlite/kv-store`, AsyncStorage, MMKV | a `Codable` JSON file, `UserDefaults`, or SwiftData for real relational data |
| state.04 | `expo-notifications` | `UserNotifications` (`UNUserNotificationCenter`) |
| state.05 | `expo-haptics` | `.sensoryFeedback` / `UIImpactFeedbackGenerator` |
| state.06 | `Appearance.setColorScheme` | `.preferredColorScheme` |

Keep the stored JSON shape of the original when you can: the same seed fixture then feeds both
apps, and a later data migration is a file copy.
