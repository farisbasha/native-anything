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
## What was measured

Streakly, Expo to Flutter, five screens, on a **hosted Android emulator** (API 34, x86_64, Pixel 6 profile, light mode) by
[`android-proof.yml`](../.github/workflows/android-proof.yml), GitHub run 49796320289. Emulator captures are kept apart from phone
captures: the Compose port's numbers on the Galaxy A22 5G are a different device and are never mixed with these.

| Screen | Verdict | Ink match | Frames matched / missing |
|---|---|---|---|
| settings | fail | 81.6 % | 13 / 8 |
| new | fail | 90.3 % | 42 / 27 |
| edit | fail | 90.3 % | 42 / 27 |
| today | fail | 92.1 % | 9 / 34 |
| habit | fail | 91.8 % | 55 / 17 |

**0 of 5 pass**, so `expo-to-flutter` stays experimental. The remaining differences are 1 to 7 dp layout offsets (header, switch,
row heights, title text box). On the emulator the original is itself unstable on `today` and `habit` (a list that loads after the first
paint), which the noise run shows (run 49796411466). The structural comparison of the accessibility trees fails 5 of 5 because Flutter
and React Native shape their trees differently; it is information, not a gate. Report and details:
[`packs/expo-to-flutter/proof`](../packs/expo-to-flutter/proof/README.md). `flutter-to-expo` has not been measured at all.
Reproduce: `gh workflow run android-proof.yml -f noise_floor=true` (see [CI](ci.md)).


## Adding another framework (use this profile as the example)

A profile is code, so it needs a maintainer review. Start from `rwa new profile <framework>`, then copy the shape of
[`src/modes/app/profiles/flutter`](../src/modes/app/profiles/flutter): `build.ts`, `inventory/modules.ts` (the table),
`inventory/scan.ts`, `inventory/render.ts`, a README with the one-command check, fixtures under `test/fixtures/<framework>/`
and `test/profile-<framework>.test.ts`. `test/profile-conformance.test.ts` runs for every profile and fails on a missing README,
a leftover `TODO(profile)`, a `test.todo`, or a module-table entry without an effort and a note.

```sh
npm run build && node --test dist/test/profile-conformance.test.js dist/test/profile-flutter.test.js
```
