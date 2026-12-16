---
when: phase=scaffold, mode=app
level: should
check: review
evidence: examples/streakly-swiftui/parity/parity-report.v0.json
---
# Same data in both apps

Screens that show user data (and every dynamic route such as `/item/[id]`) need the same data
in both apps before capture. Set `seed` in `rewrite-anything.config.json` to a command; `rwa`
runs it once per session, after both apps are installed and terminated, with:

- `RWA_UDID`: the simulator
- `RWA_ORIGINAL_DATA`: the original app's data container (`simctl get_app_container … data`)
- `RWA_NATIVE_DATA`: the native app's data container

Write the original app's storage directly (fast, deterministic, fixed ids) rather than driving
the UI:

| id | Storage | Location in the data container |
|---|---|---|
| fixtures.01 | expo-sqlite kv-store | `Documents/SQLite/ExpoSQLiteStorage`, table `storage(key, value)` |
| fixtures.02 | AsyncStorage (iOS) | `RCTAsyncLocalStorage_V1/manifest.json` under Application Support or Documents, depending on the version (check yours) |
| fixtures.03 | MMKV | `Documents/mmkv/` by default (binary format: write it through the app, e.g. a debug launch argument) |
| fixtures.04 | UserDefaults | `Library/Preferences/<bundle id>.plist` (write it before launch) |

Example: `examples/streakly-swiftui/seed/seed.mjs` writes three habits with 52 days of history
relative to today, into SQLite for the RN app and `Documents/habits.json` for the SwiftUI app.

Rules:
- fixtures.05 Generate dates relative to today, so charts and calendars always have data.
- fixtures.06 Use fixed ids (`h1`) so routes like `/habit/h1` are stable.
- fixtures.07 If the UI shows the live date, both apps must read the same clock (they do on one simulator);
  references are recaptured on a new day automatically.
- fixtures.08 If a flow can only be reached through the UI (onboarding, a modal), drive it with a Maestro
  flow in the seed command.
