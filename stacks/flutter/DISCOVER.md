---
when: phase=discover
evidence: test/fixtures/detect/flutter
---
# Flutter: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` per Flutter app (`pubspec.yaml` with `sdk: flutter`).

## run.01 Take run and build from the flutter tool
- level: must
- check: G2

`run` is `flutter run -d <device>`; `build` is `flutter build apk --release` for Android. Quote the pubspec line that
makes it a Flutter app. Read the README and CI files for flavors (`--flavor`) and `--dart-define` values.
Do: `"run": {"command": "flutter run", "evidence": {"file": "pubspec.yaml", "quote": "sdk: flutter"}}`.
Don't: record a debug build as the one the proof captures; it draws a DEBUG banner unless `debugShowCheckedModeBanner: false`.

## screens.01 Read the router yourself
- level: must
- check: G1

`rwa inventory` and `rwa routes` do not read Flutter: set `surface.source: "agent"`. Routes are the keys of
`MaterialApp(routes: {...})`, the names matched in `onGenerateRoute`, or each `GoRoute(path: ...)` of go_router.
A nested `GoRoute(path: 'edit')` under `/item/:id` is `/item/{id}/edit`. Write parameters as `{name}` with a seed sample.
Do: `GoRoute(path: '/')` in test/fixtures/detect/flutter/lib/main.dart gives `{"name": "home", "route": "/"}`.
Don't: give a URL to a page reached only by `Navigator.push(MaterialPageRoute(...))`; name it and add an unknown.

## links.01 Record how a link reaches the router
- level: must
- check: G2

Read the `<intent-filter>` with `<data android:scheme=...>` in `android/app/src/main/AndroidManifest.xml` and
`CFBundleURLSchemes` in `ios/Runner/Info.plist`. Note the `flutter_deeplinking_enabled` and `FlutterDeepLinkingEnabled`
keys. G2 opens the first route with `adb shell am start -a android.intent.action.VIEW -d <scheme>://<path> <package>`.
Do: open one route by link and check that the screen it shows is the one the router maps.
Don't: assume a link works because go_router is in the pubspec; no scheme is an unknown that blocks scaffold.

## auth.01 Find the sign-in package or call
- level: must
- check: G1

Search the pubspec for `firebase_auth`, `supabase_flutter`, `google_sign_in`, and the code for an HTTP login call.
Do: quote `firebase_auth: ^5.3.4` (test/fixtures/detect/flutter/pubspec.yaml), `"auth": {"kind": "other", "library": "firebase_auth"}`.
Don't: write a `login` path for a hosted provider; `login` is an HTTP route of the app's own API.

## seed.01 Record the storage each screen reads
- level: must
- check: G1

app.discover.02 applies. Look for `sqflite`, `drift`, `hive`, `shared_preferences` and files under `path_provider`.
Record `String.fromEnvironment` names in `env`.
Do: quote `sqflite: ^2.4.1` (test/fixtures/detect/flutter/pubspec.yaml) and the `openDatabase` call with its file name.
Don't: invent a seed script; no seed is a blocking unknown.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
