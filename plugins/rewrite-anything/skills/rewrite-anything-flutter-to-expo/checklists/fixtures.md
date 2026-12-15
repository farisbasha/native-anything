# Same data in both apps

Screens that show user data (and every dynamic route such as `/item/:id`) need the same data in both apps before
capture. Set `seed` in the config to a command; `rwa` runs it once per session with `NATIVEANY_SERIAL`,
`NATIVEANY_ORIGINAL_PKG`, `NATIVEANY_NATIVE_PKG` (and `ADB`). Private storage is reachable with `adb shell run-as <pkg>` only
if the app is debuggable.

| Flutter storage | Location under the app's data dir | Status |
|---|---|---|
| a JSON file in `getApplicationSupportDirectory()` | `files/<name>` | the pattern the Streakly port uses on its Flutter side ([seed.mjs](../../../examples/streakly-flutter/seed/seed.mjs)) |
| `shared_preferences` | `shared_prefs/FlutterSharedPreferences.xml` (keys are prefixed `flutter.`) | not tried yet; add a row once a port has seeded it |
| `sqflite` / `drift` database | `databases/<name>.db` | not tried yet |
| `hive` boxes | binary files under the documents directory | write them with the app, not by hand |

The Flutter original must be debuggable: set `android:debuggable="true"` in the scratch copy's manifest with
`tools:ignore="HardcodedDebugMode"`. Do not flip the release build type in a Gradle init script: Flutter then builds in debug mode.

Rules: generate dates relative to today; use fixed ids; if a flow can only be reached through the UI, drive it from the seed command.
