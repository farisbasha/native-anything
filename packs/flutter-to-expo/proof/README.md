# Proof

[`proof-report.v0.json`](proof-report.v0.json) (schema v0) is the proof report of the Streaks port from Flutter to Expo
([`examples/streaks-expo`](../../../examples/streaks-expo)), produced by the hosted workflow
[`android-proof.yml`](../../../.github/workflows/android-proof.yml): GitHub run 50006938500 (`ubuntu-latest`, Android emulator
API 34 `google_apis` x86_64, profile `pixel_6`, light, Flutter 3.50.3, Expo SDK 58). Original: `lenivalestevao/flutter-habit-tracker`
at `1a7bcfa`, built in the job from `examples/streaks-expo/original/` (three behaviour-preserving patches, listed in its `MAPPING.md`).
The full-size captures are committed in `examples/streaks-expo/proof/captures` and re-judged by `scripts/trust/check-captures.mjs`.

**This is an emulator capture, not a phone.** Numbers are never mixed with physical-device numbers.

| Screen | Verdict | Ink match | Frames matched / missing | Worst frame offset | Noise floor (original vs itself) |
|---|---|---|---|---|---|
| today | pass | 99.26 % | 17 / 0 | 0.0 dp | 100 %, 0 px² cluster |
| stats | pass | 99.08 % | 8 / 0 | 0.0 dp | 100 %, 0 px² cluster |
| habit | pass | 99.06 % | 8 / 0 | 0.0 dp | 100 %, 0 px² cluster |
| new (bottom sheet) | pass | 99.21 % | 23 / 0 | 0.0 dp | 99.97 %, 70 px² cluster (the blinking caret) |

**4 of 4 screens pass (the line is 98.5 % ink).**

Showcase run: [50006938500](https://github.com/farisbasha/rewrite-anything/actions/runs/50006938500), dispatched on `main` at `e52de867` (after the css-what and minimatch overrides of the port); the report is that run's, ledger entry `flutter-to-expo/2026-12-17-50006938500`. The ink numbers equal the previous run's to the second decimal. The pack stays `experimental` (one application, no ledger run yet).
## Where the proof build differs from the product build

- **Soft keyboard:** the proof build (`examples/streaks-expo/build.sh` sets `EXPO_PUBLIC_RWA_PROOF=1`) does not open the soft keyboard when the
  name field on the New habit sheet is focused. The product build does. Reason: the Flutter original opens no keyboard on the emulator (hardware
  keyboard on), while React Native does, and Android's 24 dp keyboard bar moves the whole sheet, so the two would not be the same screen.
  The `new` result therefore holds for the sheet without the keyboard; the keyboard itself was not compared.
- **Hand-measured nudges:** some residual text offsets of 1 to 2 px are applied as measured `translate` nudges with no known cause (listed in
  `examples/streaks-expo/MAPPING.md`).

History: first run failed every screen (ink 71 to 86 %). What moved the numbers: the black strip under the app on Android 14 and older,
exact fractional text boxes, the strikethrough, the fitted FAB shadow, the Yoga rounding rule (`src/fx.ts`), and a measured rebuild of the
New habit sheet (first draft ink 9.8 %). Rules: [`mappings/measured-on-emulator.md`](../mappings/measured-on-emulator.md).

Reproduce: the command in [`examples/streaks-expo/MAPPING.md`](../../../examples/streaks-expo/MAPPING.md) (also run with `screens` empty for all four).

## iOS (in progress, branch only; no ledger entry yet)

The iOS surface is proved with `ios-proof.yml` on a hosted macOS runner (iPhone 16 simulator, iOS 26.5). The config is
`examples/streaks-expo/rewrite-anything.ios.config.json`, and what it covers was written down before the runs in
`examples/streaks-expo/PREREG-IOS.md`. The Flutter original is a debug build, because Flutter cannot build a release app for the
simulator. Both apps run in capture mode: a steady caret, and no keyboard introduction or suggestions. With that, the original
measured 0 px² of noise against itself on all three screens (3 captures per screen, branch run 50207581006).

Not covered on iOS:

- **stats.** The original can only be captured as a debug build, which paints an overflow indicator that a release build does not
  (the 7-day bars overflow their box by 14 dp). Android, a release build, covers stats.
- **The blinking caret.** Both sides show a steady caret in capture mode (`PREREG-IOS.md`).
- Planted defects d6 and d7, which are on stats: not run on iOS.

Newest branch run, 50226789053 (port at `b08bd840`, not a ledger run): **0 of 3 pass**.

| Screen | Verdict | Ink match | Largest cluster | Where |
|---|---|---|---|---|
| today | fail | 96.31 % | 233 px² | the summary card's text (Display face) and the tile titles |
| habit | close | 96.51 % | 766 px² | the stat tiles' numbers and labels, the title |
| new | close | 99.33 % | 72 px² | frame check: "New habit" 3 pt wider, the merged field label, "Goal" clipped by the keyboard in Flutter's semantics |

What is left is mostly text. Flutter's Skia draws SF from one optical size for each style (the 29 pt display face, or the default text face),
while native text uses the optical size of its own point size, and React Native has no documented way to pin it. This is a real
platform difference (see `docs/flutter.md`, "Why Flutter text and native text differ on iOS"), so these screens are reported as they
are: no threshold, waiver or mask was changed. The FAB shadow now matches to within one level per channel, using the rule measured with
the platform probe.

Rules for iOS: [`mappings/ios-rules.md`](../mappings/ios-rules.md) and [`mappings/ios-original.md`](../mappings/ios-original.md).

