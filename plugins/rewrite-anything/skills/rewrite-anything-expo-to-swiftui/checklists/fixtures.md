# Same data in both apps

Screens that show user data (and every dynamic route such as `/item/[id]`) need the same data
in both apps before capture. Set `seed` in `nativeany.config.json` to a command; `nativeany`
runs it once per session, after both apps are installed and terminated, with:

- `NATIVEANY_UDID`: the simulator
- `NATIVEANY_ORIGINAL_DATA`: the original app's data container (`simctl get_app_container … data`)
- `NATIVEANY_NATIVE_DATA`: the native app's data container

Write the original app's storage directly (fast, deterministic, fixed ids) rather than driving
the UI:

| Storage | Location in the data container |
|---|---|
| expo-sqlite kv-store | `Documents/SQLite/ExpoSQLiteStorage`, table `storage(key, value)` |
| AsyncStorage (iOS) | `RCTAsyncLocalStorage_V1/manifest.json` under Application Support or Documents, depending on the version (check yours) |
| MMKV | `Documents/mmkv/` by default (binary format: write it through the app, e.g. a debug launch argument) |
| UserDefaults | `Library/Preferences/<bundle id>.plist` (write it before launch) |

Example: `examples/streakly-swiftui/seed/seed.mjs` writes three habits with 52 days of history
relative to today, into SQLite for the RN app and `Documents/habits.json` for the SwiftUI app.

Rules:
- Generate dates relative to today, so charts and calendars always have data.
- Use fixed ids (`h1`) so routes like `/habit/h1` are stable.
- If the UI shows the live date, both apps must read the same clock (they do on one simulator);
  references are recaptured on a new day automatically.
- If a flow can only be reached through the UI (onboarding, a modal), drive it with a Maestro
  flow in the seed command.
