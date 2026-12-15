# Navigation and state: expo-router / React Navigation to Flutter

Evidence for every row: the Streakly Flutter port ([`main.dart`](../../../examples/streakly-flutter/lib/main.dart),
[`store.dart`](../../../examples/streakly-flutter/lib/store.dart)) unless a doc link is given.

## Navigation

| React Native / Expo | Flutter | Why / trap |
|---|---|---|
| expo-router file tree (`app/habit/[id].tsx`) | `onGenerateRoute` with a path switch, or `go_router` `GoRoute(path: '/habit/:id')` | The sample uses the SDK `Navigator` and no package: five routes do not justify one. Past about 10 routes or nested tabs, use `go_router` ([docs](https://pub.dev/packages/go_router)); it maps one file to one `GoRoute`. |
| `_layout.tsx` (Stack, Tabs) | `ShellRoute` / `StatefulShellRoute` (go_router), or a `Scaffold` with `IndexedStack` | A layout wraps its children and keeps its own state: the shell route is the same idea. |
| `router.push('/settings')` | `Navigator.of(context).pushNamed('/settings')` | Named routes go through `onGenerateRoute`. |
| `router.back()` | `Navigator.of(context).maybePop()` | `maybePop` respects `PopScope`, like the hardware back button. |
| `router.dismissTo('/')`, `popToTop` | `Navigator.popUntil((r) => r.isFirst)` | The sample pops to the first route after a delete. |
| Stack slide transition (`animation: 'slide_from_right'`) | `PageRouteBuilder` with `SlideTransition` (280 ms, the RN easing curve) | The Material page transition on Android is a zoom, not a slide: build the route yourself to match RN. |
| Deep link `habitsapp://habit/h1` | Intent filter in `AndroidManifest.xml` plus `FlutterActivity.getInitialRoute` override | Flutter splits an initial route `/a/b` into `/`, `/a`, `/a/b` and builds all of them. Override `onGenerateInitialRoutes` to return only home plus the target ([`main.dart`](../../../examples/streakly-flutter/lib/main.dart)). |
| `--es NativeAnyRoute /habit/h1` (parity harness) | Same `getInitialRoute` override reads the intent extra | [`snippets/MainActivity.kt`](../snippets/MainActivity.kt). |
| `useLocalSearchParams()` | Parse `RouteSettings.name` (or `GoRouterState.pathParameters`) | Parameters arrive as strings in both. |

## State

| React Native / Expo | Flutter | Why / trap |
|---|---|---|
| Context + `useState` store (`habits-store.tsx`) | `ChangeNotifier` + `ListenableBuilder` (SDK) | One notifier per store; rebuild only what listens. [Flutter state options](https://docs.flutter.dev/data-and-backend/state-mgmt/options). |
| Zustand | `ChangeNotifier`, or Riverpod `Notifier` | Selector-style subscriptions need Riverpod `select`, or split the notifier. |
| Redux Toolkit | `bloc` / `flutter_bloc`: actions become events, reducers become `on<Event>` | Keep the reducer pure and port its tests first. |
| `useEffect(() => {...}, [dep])` | `initState` / `didUpdateWidget` / `ref.listen` | No dependency array: you decide when it runs. |
| `useMemo` | compute in `build` (cheap) or cache in the notifier | Do not cache until a profile says so. |
| expo-sqlite `kv-store` JSON blob | `File('$filesDir/habits.json')`, same JSON shape | Keep the stored shape identical: one fixture seeds every port. Get `filesDir` over a platform channel instead of adding `path_provider`. |
| `AsyncStorage` | `shared_preferences` | Keys carry over, but the files differ: export and re-import real user data. |
| Reanimated `withTiming` | `TweenAnimationBuilder` / `AnimatedContainer` with the same duration and curve | Use the same cubic: RN `Easing.bezier(0.2, 0, 0, 1)` is `Cubic(0.2, 0, 0, 1)`. |
