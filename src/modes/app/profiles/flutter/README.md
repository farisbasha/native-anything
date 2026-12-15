# Profile: flutter

How rewrite-anything builds, reads and checks a Flutter app. A profile is code (TypeScript, no Flutter SDK needed
to run it); packs ([`flutter-to-expo`](../../../../../packs/flutter-to-expo), [`expo-to-flutter`](../../../../../packs/expo-to-flutter))
are the data that sits on top.

| File                   | What it does                                                                                                                                                                                             |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build.ts`             | `flutter build apk --release --target-platform android-arm64` (or the command your config names) for either side                                                                                         |
| `inventory/scan.ts`    | `rwa inventory` for Flutter: pubspec (via the YAML parser), routes (go_router, auto_route, named routes, `onGenerateRoute`, widget classes), reach per screen, platform channels, difficulty, port order |
| `inventory/modules.ts` | `MODULE_TABLE`: pub.dev packages to Expo / React Native counterparts, with effort and a note                                                                                                             |
| `inventory/render.ts`  | `inventory.md`                                                                                                                                                                                           |

What the scanner is: source patterns, never a Dart analyzer. It reads text with comments removed and balanced
parentheses. It will miss routes built by loops or code generation (`*.gr.dart` is skipped on purpose) and says so
in `warnings` when it falls back to counting widgets named `*Screen`, `*Page`, `*View`.

## Check it in one command

```sh
npm run build && node --test dist/test/profile-flutter.test.js
node dist/src/cli.js inventory test/fixtures/flutter/go-router-app
```

## Add another table entry or another router

1. A package: add one `e(...)` line to `MODULE_TABLE`. Every entry needs a `note` with the trap, not a restatement.
2. A router: add a function like `goRoutes` in `scan.ts` that returns `{ route, widget, source }`, call it in
   `scanFlutter`, and add a fixture under `test/fixtures/flutter/` plus an assertion in `test/profile-flutter.test.ts`.
3. Run the test above and `npm run lint`.

Never run code from a sample app on a maintainer machine: the scanner only reads files, and the build runs only the
command your own config names.
