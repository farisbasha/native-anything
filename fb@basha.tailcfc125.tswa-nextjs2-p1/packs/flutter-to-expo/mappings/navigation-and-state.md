# Navigation and state: Flutter to expo-router

Evidence: upstream docs per row ([Flutter navigation](https://docs.flutter.dev/ui/navigation), [expo-router](https://docs.expo.dev/router/introduction/), [go_router](https://pub.dev/packages/go_router)); the reverse direction is measured in the Streakly port ([`main.dart`](../../../examples/streakly-flutter/lib/main.dart)).

| Flutter | Expo / React Native | Why / trap |
|---|---|---|
| `GoRoute(path: '/habit/:id')` | `app/habit/[id].tsx` | One route, one file. `rwa inventory` lists the routes it found, with the declaring widget. |
| nested `GoRoute(routes: [...])` | folder with `_layout.tsx` | Child paths are relative in go_router and absolute in the file tree. |
| `ShellRoute` / `StatefulShellRoute` | `_layout.tsx` (`Tabs`, `Stack`) | Redirect guards become a redirect in the layout. |
| `Navigator.pushNamed` / `push(MaterialPageRoute)` | `router.push('/x')` | Route arguments become path or search parameters. |
| `Navigator.pop` | `router.back()` | |
| `onGenerateRoute` | expo-router's file tree | There is no central switch: add one file per case. |
| `ChangeNotifier` + `provider` / `ListenableBuilder` | React context + hooks, or Zustand | Port the state shape and notifications, then the widgets. |
| Riverpod `Notifier` | Zustand store | Selectors: `useStore((s) => s.x)`. |
| `bloc` / `Cubit` | Redux Toolkit slice / Zustand | Events to actions; states to the store. |
| `shared_preferences`, `hive` | `AsyncStorage`, `expo-sqlite/kv-store` | Existing user data does not carry over; plan an export. |
| deep links in `AndroidManifest.xml` | `scheme` in `app.json` plus `intentFilters` | Same URIs, so existing links keep working. |
