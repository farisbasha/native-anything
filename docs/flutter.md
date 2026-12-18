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
| Pack `flutter-to-expo` | [`packs/flutter-to-expo`](../packs/flutter-to-expo) | experimental, one app measured: Streaks, 4 of 4 screens pass on the emulator ([proof](../packs/flutter-to-expo/proof/README.md)) |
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
| settings | close | 97.4 % | 21 / 0 |
| new | pass | 99.62 % | 69 / 0 |
| edit | pass | 99.33 % | 69 / 0 |
| today | pass | 99.08 % | 43 / 0 |
| habit | pass | 99.17 % | 72 / 0 |

**4 of 5 pass** (run 49854046830, port on `RNView` / `RNText`); settings is `close` at 97.4 %, the rest is Flutter's text rasteriser
(see [the proof](../packs/expo-to-flutter/proof/README.md)), so `expo-to-flutter` stays experimental until a ledger run passes. A judge-level anti-aliasing tolerance was measured and not adopted ([why](trust/aa-tolerance.md)). Every
element frame is within 0.4 dp. The structural comparison of the accessibility trees fails 5 of 5 because Flutter and React Native shape
their trees differently; it is information, not a gate. `flutter-to-expo` was measured on one app (Streaks), see its proof README.
Reproduce: `gh workflow run android-proof.yml -f noise_floor=true` (see [CI](ci.md)).


## Why Flutter text and native text differ on iOS

Flutter and a native port both use the system font (SF) on iOS, but they do not lay it out the same way:

- **Tracking.** UIKit and TextKit apply SF's size-dependent tracking (the font's `trak` table). Flutter's Skia turns it off.
  This can be corrected: a port can cancel it with a `letterSpacing` computed from the table for each size (the flutter-to-expo
  pack's rule).
- **Optical size.** Skia makes every size from one copy of the font with a fixed optical size: the 29 pt display face for headlines,
  the default text face for body styles. Native text gets the optical size of its own point size. A React Native port can ask for
  Flutter's optical size with the documented `fontVariationSettings` style (`'opsz' 29`; tested with React Native 0.88; the
  flutter-to-expo pack's rule). Text styles below 17 pt need nothing, because SF's optical-size axis starts at 17 on both sides.
- **Rendering.** Skia and CoreText rasterise the same outlines slightly differently.

An iOS proof of a Flutter-to-native port therefore reports these differences instead of hiding them; the pack's proof README
names the affected screens. The same holds the other way round: a Flutter port of a native iOS app draws its text with the
platform's renderer (see the expo-to-flutter pack).

## Adding another framework (use this profile as the example)

A profile is code, so it needs a maintainer review. Start from `rwa new profile <framework>`, then copy the shape of
[`src/modes/app/profiles/flutter`](../src/modes/app/profiles/flutter): `build.ts`, `inventory/modules.ts` (the table),
`inventory/scan.ts`, `inventory/render.ts`, a README with the one-command check, fixtures under `test/fixtures/<framework>/`
and `test/profile-<framework>.test.ts`. `test/profile-conformance.test.ts` runs for every profile and fails on a missing README,
a leftover `TODO(profile)`, a `test.todo`, or a module-table entry without an effort and a note.

```sh
npm run build && node --test dist/test/profile-conformance.test.js dist/test/profile-flutter.test.js
```
