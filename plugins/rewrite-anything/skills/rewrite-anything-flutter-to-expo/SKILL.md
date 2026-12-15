---
name: rewrite-anything-flutter-to-expo
description: Port a Flutter app to Expo (React Native) one screen at a time, and check each screen against the original on a real Android device with `rwa parity`. Use when asked to rewrite, migrate or port a Flutter app (or some of its screens) to Expo / React Native, or to compare an Expo screen with a Flutter screen. Experimental, the method is the reverse of the measured Expo-to-Flutter pack and has no measured proof yet.
---

# rewrite-anything pack: Flutter to Expo, one checked screen at a time

You port screens. The `rwa` CLI (rewrite-anything; `nativeany` also works) checks them. A screen is done only when
`rwa parity <screen>` prints **PASS**. Never mark a screen done on your own judgement, and never edit thresholds,
masks or flats to make a screen pass.

**Status: experimental, not measured.** The Flutter profile (inventory, assess, build) is tested on fixtures. The
checking loop was run on the other direction (Streakly, Expo to Flutter: `packs/expo-to-flutter/proof`). Nothing here
has been run end to end with a Flutter original; the first port that does so should record its numbers in `proof/`.
Read `proof/README.md` for what to expect.

Android first. Requirements: Node 20+, `adb`, one Android device with USB debugging. The Flutter SDK is needed only to build the
original: do not build on a small machine (use `snippets/flutter-build.yml` as a GitHub workflow, or a build host).
Run `npx rewrite-anything doctor --platform android` first and fix every FAIL line.

## Guardrails

- **Do not change the Flutter app's behaviour.** It is the reference. Two build-time edits are allowed and must be listed
  in `MAPPING.md`: an intent filter so a deep link opens each route, and `SemanticsBinding.instance.ensureSemantics()` in
  `main()` so the accessibility tree (what the frame check reads) is always on (`snippets/`). Do them in a scratch copy.
- **Keep a mapping file** (`MAPPING.md` next to the Expo app): every Dart file to TS file, every rule used.
- **Same data on both sides.** The Flutter app's storage differs per package; write the same fixture into both
  (`checklists/fixtures.md`).
- **Honest results.** If a screen cannot reach the threshold, leave it `close` and write down why. Charts and
  `CustomPaint` screens are drawn, not composed: compare them by pixels only and say so.
- **The device is shared.** `rwa parity` changes night mode, font scale and demo mode; `rwa shutdown` puts them back.
- **Real React Native.** Function components, hooks, expo-router, typed props. Use an Expo module only where the
  Flutter app used a plugin for the same thing (`mappings/native-modules.md`).

## Method

1. **Inventory.** `npx rewrite-anything inventory <flutter-app> --init`. It reads `pubspec.yaml`, finds routes (go_router,
   auto_route, named routes, `onGenerateRoute`, or widgets named `*Screen`/`*Page`/`*View`), follows imports to size each
   screen, lists platform channels and custom painters, and proposes a port order. `rwa assess <flutter-app>` gives the card.
2. **Build the original once.** `flutter build apk --release --target-platform android-arm64` (the CI workflow in `snippets/`
   does this). The APK must be debuggable for the seed (`checklists/fixtures.md`).
3. **Scaffold the Expo app**: `npx create-expo-app`, expo-router, the theme tokens first (names and values from the Dart
   theme), then `snippets/` helpers. Add the route hook so each screen can be opened for the capture.
4. **Capture references** with `rwa capture`; the original opens through its deep link.
5. **Port one screen** in inventory order. Read the widget and everything it builds. Use `mappings/layout-rules.md` and
   `mappings/widgets.md`. Port the data logic too (formatters, derived values).
6. **Parity loop.** `rwa parity <screen>`. Fix one cause per iteration. Expo builds take minutes: use a Release build with the
   bundle embedded, not Expo Go, for the final numbers.
7. **Next screen, then report.** `rwa report`, `rwa report convert`, `rwa shutdown`.

## What to expect

Flutter draws every pixel itself, so its text layout (its own line boxes) and the Material widgets' default sizes differ from
React Native's views. The reverse of the Expo-to-Flutter findings applies (`packs/expo-to-flutter/mappings/text-and-fonts.md`).
A Flutter screen can be pixel-matched by an RN screen only with care for text boxes; if ink stays below the line after
the layout is right, report it as `close` instead of tuning against the diff.

## References

- `mappings/layout-rules.md`, `mappings/widgets.md`, `mappings/text-and-fonts.md`, `mappings/navigation-and-state.md`,
  `mappings/native-modules.md`, `mappings/theming-and-assets.md`.
- `checklists/`: pre-port, per-screen, fixtures, thresholds, done-when.
- `snippets/`: original-side changes and the build workflow.
