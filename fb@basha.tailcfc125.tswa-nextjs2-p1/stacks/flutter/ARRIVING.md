---
when: phase=scaffold|port|fix
evidence: test/fixtures/detect/flutter/lib/main.dart
---
# Flutter: arriving (the port is Flutter)

## setup.01 Map every original route to a GoRoute with the same path
- level: must
- check: G10

Use go_router so a link's path selects the screen: `/habit/:id` becomes `GoRoute(path: '/habit/:id')`.
Do: start from `GoRouter(routes: [GoRoute(path: '/')])` (test/fixtures/detect/flutter/lib/main.dart) and add one `GoRoute` per route.
Don't: reach screens only through `Navigator.push`; no link opens them.

## setup.02 Register the original's scheme on both platforms
- level: must
- check: G10

Add the `VIEW` intent filter with `<data android:scheme="<scheme>" />` to the Android manifest and the scheme to
`CFBundleURLSchemes` in `ios/Runner/Info.plist`. Check which path reaches the router: in `<scheme>://habit/h1` the
host is `habit` and the path only `/h1`, so map the link to the original's route before go_router matches it.
Do: `adb shell am start -a android.intent.action.VIEW -d <scheme>://habit/h1 <package>` shows the habit screen.
Don't: assume the link reached the router because the app opened.

## setup.03 Hide the debug banner
- level: must
- check: G10

Set `debugShowCheckedModeBanner: false` on `MaterialApp`, or capture a release build.
Do: `MaterialApp.router(debugShowCheckedModeBanner: false, routerConfig: router)`.
Don't: compare a screen with the DEBUG ribbon in its corner.

## setup.04 Seed the store the original uses
- level: must
- check: G9

app.scaffold.02 applies. Keep the original's stored shape (JSON file, SQLite table, preferences keys) so one fixture
feeds both apps. On Android the seed writes app data with `adb shell run-as`, which needs a debuggable build.
Do: read the same file name under `getApplicationDocumentsDirectory()` that the seed writes.
Don't: create records from the UI before a capture.

## setup.05 Open routes without a transition in test builds
- level: should
- check: review

Return `NoTransitionPage` from each `GoRoute.pageBuilder` when a `--dart-define` test flag is set, so a capture never
shows a half-finished push.

## setup.06 Build release for the proof
- level: should
- check: review

Use `flutter build apk --release` for Android. Bundle fonts under `fonts:` in `pubspec.yaml` and set `fontFamily`, or
use the platform font the original uses.
