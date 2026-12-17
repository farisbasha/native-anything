---
name: rewrite-anything-expo-to-flutter
description: Port a React Native / Expo app to Flutter one screen at a time, and check each screen against the original on a real Android device with `rwa prove` (pixel ink-match plus uiautomator element frames in dp). Use when asked to rewrite, migrate or port an RN/Expo app (or some of its screens) to Flutter, or to compare a Flutter screen with an RN screen.
---

# rewrite-anything pack: React Native to Flutter, one checked screen at a time

You port screens. The `rwa` CLI (rewrite-anything) checks them. A screen is done only when
`rwa prove <screen>` prints **PASS**. Never mark a screen done on your own judgement, and never edit thresholds,
masks or flats to make a screen pass.

Flutter paints with its own engine (Skia / Impeller), not with the platform's views, so two things differ from the
Compose pack: the element tree comes from Flutter's accessibility tree (you must keep it on), and text is laid out
by Flutter, so the RN line boxes have to be reproduced on purpose (`mappings/text-and-fonts.md`).
Android first; iOS is not measured yet.

Requirements: Node 20+, `adb`, one Android device with USB debugging. The Flutter SDK is only needed to build: do not
build on a small machine. Use the GitHub workflow `flutter-build.yml` (`snippets/flutter-build.yml`) and download
the APK, or `FLUTTER_BUILD_HOST=user@host ./build.sh` to build on a box you control. Run
`npx rewrite-anything doctor --platform android` first and fix every FAIL line.

## Guardrails

- **Do not change the React Native app.** It is the reference. Read it; never edit it. The one build-time change
  is outside the app source: the Release APK must be debuggable so `adb shell run-as` can seed the same fixture
  into both apps (`checklists/fixtures.md`).
- **Keep a mapping file** (`MAPPING.md` next to the Flutter app): every RN file to Dart file, every layout rule
  used, every calibrated offset with the proof run that justified it.
- **Same data on both sides.** Dynamic routes (`/item/[id]`) need a seed hook that writes the same fixture into both apps.
- **Honest results.** If a screen cannot reach the threshold, leave it as `close` and write down why. Do not crop,
  mask or re-shoot to hide a difference. Masks are only for content that is different by nature (clock, live date).
- **The device is shared.** `rwa prove` changes night mode, font scale and status-bar demo mode and puts them back with
  `rwa shutdown`. Never touch apps that are not part of the port.
- **Real Flutter.** Idiomatic widgets, `ChangeNotifier` or the state package the team already uses, immutable models.
  Draw a control yourself only where the Material widget differs from the RN one, and note each use.
- **Dependencies.** Prefer no pub.dev package until you need one: the sample port has none beyond the SDK. Every package
  you add must be licence-checked and pinned by the committed `pubspec.lock`.

## Method

1. **Inventory.** `npx rewrite-anything inventory <rn-app> --init`. Read `.rewrite-anything/inventory.md`: routes, deep-link
   scheme, native modules, suggested port order. Set `"platform": "android"`, the package names and the APK paths.
2. **Build the original once.** Release APK, bundle embedded, no Metro: `npx expo prebuild -p android`, then
   `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a` (see the Compose pack's build notes).
3. **Scaffold the Flutter app** next to the RN app: `pubspec.yaml`, the theme tokens first (same names and hex values as
   the RN constants), then the Android overlay from `snippets/` (`MainActivity.kt`: route intent extra and the two
   platform channels), `snippets/build.sh`, and `main.dart` with `SemanticsBinding.instance.ensureSemantics()`.
4. **Capture references.** `rwa capture` opens every route in the original app and saves a screenshot plus the
   uiautomator element list (cached per day).
5. **Port one screen** in inventory order. Read the RN screen and every component it renders. Translate layout with
   `RNView` (`snippets/rn_view.dart`, rules in `mappings/layout-rules.md`) and text with `RNText` (`snippets/rn_text.dart`). Port the data logic too.
6. **Build and check.** Push the branch (or run the workflow by hand), download the artifact to the path the config names,
   then `rwa prove <screen> --no-build`. Read the cluster lines: each says where (dp) and by how much the Flutter
   content is off. Fix one cause per iteration. A Flutter CI build is minutes, not seconds: batch several fixes per
   build, and use the cluster offsets to decide them.
7. **Next screen.** Shared widgets fixed on one screen improve the others; rerun earlier screens before you finish.
8. **Report.** `rwa report` writes the board; `rwa report convert` writes the proof report (schema v0). Run `rwa shutdown`.

## Reading proof output

On Android the `pt` in proof lines are dp (`wm density / 160`). **ink** is the score that counts (mismatched pixels over
pixels that are not a flat surface colour). A **cluster** over 150 px² fails even at high ink. Frame rows: `ok` within 2 dp,
`box` = RN reports a stretched box and Flutter the text box (fine), `OFF` = misplaced, `MISS` = no element with that label.
Mirror RN's label with `Semantics(label: ...)` (see `mappings/layout-rules.md`, Accessibility).

Details: `checklists/prove-loop.md`, thresholds and their evidence: `checklists/thresholds.md`.

## References

- `mappings/layout-rules.md`: RN Yoga layout to Flutter widgets, with evidence.
- `mappings/text-and-fonts.md`: line boxes, font size rounding, weights, emoji, letter spacing.
- `mappings/navigation-and-state.md`: expo-router / React Navigation to Navigator, stores to `ChangeNotifier`, deep links.
- `mappings/native-modules.md`: Expo modules and their Flutter counterparts; platform channels.
- `mappings/theming-and-assets.md`: tokens, dark mode, fonts, images, icons.
- `checklists/`: pre-port, per-screen, fixtures, proof loop, thresholds, done-when.
- `snippets/`: `MainActivity.kt`, `rn_view.dart`, `rn_text.dart`, `build.sh`, `flutter-build.yml`.
