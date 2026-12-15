# Same data in both apps

Screens that show user data (and every dynamic route such as `/item/[id]`) need the same data
in both apps before capture. Set `seed` in the config to a command; `rwa` runs it once per
session, after both apps are installed and force-stopped, with:

- `NATIVEANY_SERIAL`: the adb serial of the device
- `NATIVEANY_ORIGINAL_PKG`: the original app's package
- `NATIVEANY_NATIVE_PKG`: the native app's package
- `ADB`: path to adb, when set in your environment

An app's private storage is reachable with `adb shell run-as <pkg>` only if the app is
debuggable. Build both Release APKs debuggable: a Gradle init script for the RN app (`packs/expo-to-compose/snippets/debuggable-release.gradle`), and `android:debuggable="true"` in the Flutter manifest overlay (with `tools:ignore="HardcodedDebugMode"`; a Gradle init script on the Flutter build makes Flutter build in debug mode, do not use one). Push the file to `/data/local/tmp`, then copy it with
`run-as <pkg> sh -c 'cp ... files/...'`.

| Storage | Location under the app's data dir | Status |
|---|---|---|
| expo-sqlite kv-store | `files/SQLite/ExpoSQLiteStorage`, table `storage(key, value)`; delete `-wal` and `-shm` first | used by the sample; the seeded data showed on screen |
| AsyncStorage, MMKV, SharedPreferences | not tried yet | add a row with the path once a port has seeded it |

Example: `examples/streakly-flutter/seed/seed.mjs` writes three habits with 52 days of history
relative to today, into SQLite for the RN app and `files/habits.json` for the Flutter app. The Flutter app learns the
path over a platform channel (`filesDir` in `snippets/MainActivity.kt`), so no `path_provider` package is needed.

Rules:
- Generate dates relative to today, so charts and calendars always have data.
- Use fixed ids (`h1`) so routes like `/habit/h1` are stable.
- If the UI shows the live date, both apps read the same device clock; references are
  recaptured on a new day automatically.
- If a flow can only be reached through the UI (onboarding, a modal), drive it from the seed command with `adb shell input` or a Maestro flow.
