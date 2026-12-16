# Flutter (experimental)

Flutter is a first-class framework in rewrite-anything, in both directions: it can be the original (Flutter to Expo) or the
port (Expo to Flutter). This page says what is built, what was measured and what was not.

## What is built

| Piece | Where | Status |
|---|---|---|
| Detection, `rwa assess` card (screens, risky plugins, effort for Expo) | `src/core/assess/` | tested on fixtures |
| `rwa inventory <flutter-app>`: pubspec, router (go_router, auto_route, named routes, `onGenerateRoute`, widget classes), per-screen reach, platform channels, custom painters, port order, starter config | [`src/modes/app/profiles/flutter`](../src/modes/app/profiles/flutter) | tested on fixtures |
| Build: `flutter build apk --release --target-platform android-arm64` (or your own `build` command) | `profiles/flutter/build.ts` | used for the proof |
| CI build on a hosted runner, no Flutter SDK on your machine | [`.github/workflows/flutter-build.yml`](../.github/workflows/flutter-build.yml) | used for the proof |
| Pack `expo-to-flutter` | [`packs/expo-to-flutter`](../packs/expo-to-flutter) | experimental, one measured port |
| Pack `flutter-to-expo` | [`packs/flutter-to-expo`](../packs/flutter-to-expo) | experimental, **not measured** |
| Sample port: Streakly, Expo to Flutter, five screens | [`examples/streakly-flutter`](../examples/streakly-flutter) | measured, see below |

iOS is not built or measured. Flutter on the web and desktop are out of scope.

## Build Flutter without installing it

Flutter builds are heavy (the SDK, Gradle caches and the NDK need several GB, and a cold build takes minutes), so the
project builds APKs on GitHub's runners:

```sh
gh workflow run flutter-build.yml -f project=examples/streakly-flutter
gh run download <run-id> -n flutter-apk -D build/            # app-release.apk, versions.txt, pubspec.lock
```

The workflow pins Flutter (3.50.3), Java 17 and every action by commit, caches Gradle, and runs `flutter analyze`
before the build. The project folder needs a `build.sh` that leaves `build/app/outputs/flutter-apk/app-release.apk`
(copy `examples/streakly-flutter/build.sh`). It builds only projects that are in this repository. To build on a machine you control, set
`FLUTTER_BUILD_HOST=user@host` for the example's `build.sh`.

## Config

Same as [Android mode](android.md). With a Flutter port as the native side:

```json
"native": {
  "bundleId": "dev.rewriteanything.streakly_flutter",
  "app": "build/app/outputs/flutter-apk/app-release.apk",
  "build": "./build.sh",
  "routeMode": "launch-arg"
}
```

`build.sh` returns at once when the APK already exists, so a downloaded CI artifact is used as is. With a Flutter original, set
`original.project` to the folder with `pubspec.yaml` (`rwa capture --build` then runs the Flutter build line) or `original.build`.
The driver opens the original through its deep link, so the Flutter app needs an intent filter and a router that reads the initial
route (`packs/flutter-to-expo/snippets`).

## What the check sees in a Flutter app

- **Element frames** come from `uiautomator dump`, which reads Flutter's accessibility (semantics) tree. Keep it on with
  `SemanticsBinding.instance.ensureSemantics()`, and give tappables the labels the other app has.
- **Pixels** are Flutter's own rasteriser, not the platform's text stack, so text can differ by an anti-aliased pixel even with identical boxes.
{{RESULT}}

## Adding another framework (use this profile as the example)

A profile is code, so it needs a maintainer review. Start from `rwa new profile <framework>`, then copy the shape of
[`src/modes/app/profiles/flutter`](../src/modes/app/profiles/flutter): `build.ts`, `inventory/modules.ts` (the table),
`inventory/scan.ts`, `inventory/render.ts`, a README with the one-command check, fixtures under `test/fixtures/<framework>/`
and `test/profile-<framework>.test.ts`. `test/profile-conformance.test.ts` runs for every profile and fails on a missing README,
a leftover `TODO(profile)`, a `test.todo`, or a module-table entry without an effort and a note.

```sh
npm run build && node --test dist/test/profile-conformance.test.js dist/test/profile-flutter.test.js
```
