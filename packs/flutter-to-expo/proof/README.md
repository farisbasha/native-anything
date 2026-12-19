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

Newest ledger run: [50369384636](https://github.com/farisbasha/rewrite-anything/actions/runs/50369384636), dispatched on `main` at
`012a9f9d` (the port after #556: defect hooks and the Android-only nudges), ledger entry `flutter-to-expo/2026-12-18-50369384636`,
result pass, 4 of 4: today 99.32 %, stats 99.09 %, habit 99.04 %, new 99.20 % ink, every frame at 0 dp. Its first attempt (50365739597) never booted the emulator (sdkmanager download error) and
is in the ledger as `error`. The pack stays `experimental`: it declares iOS and Android, and has no passing iOS ledger entry yet.
The committed report and the table are the earlier showcase run 50006938500 (main at `e52de867`). The iOS rules of `f2e/ios-opsz` were
checked on Android with branch run 50384649208: the same four numbers.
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

Ledger run on main 50417528490 (19 Dec, the port of #738): **1 of 3** (today 98.07 % close, habit 99.47 % pass, new 99.49 % close),
recorded as `fail`. Newest branch run, 50425916771 (`f2e/ios-next`, not a ledger run): **1 of 3 pass**.

| Screen | Verdict | Ink match | Largest cluster | What is left |
|---|---|---|---|---|
| today | close | 98.75 % | 1 px² | pixels pass; frame check: "Meditate" (the fourth tile) is cut by the navigation bar in Flutter's semantics (d=11) |
| habit | pass | 99.47 % | 1 px² | all frames matched |
| new | close | 99.49 % | 72 px² | frame check: "Goal" is cut by the keyboard in Flutter's semantics (d=9) |

What moved today from 98.07 to 98.75 %: the strikethrough is centred on its position, as Skia's `draw_line_as_rect` draws it (the
rule had it hanging below). The name field is now one element like Flutter's (`ios-widgets.md`). What is left on today and new is one
platform difference: Flutter clips every semantics rect to its scroll viewport, and UIKit reports full frames (`ios-widgets.md`,
"Known difference"). No threshold, waiver or mask was changed.

Still open: the streak lines of all four today tiles are 0.33 pt (1 px) lower in the port (vertical ink centroid 0.97 px lower; the
titles match within 0.3 px). Flutter's even-leading baseline and React Native's `RCTApplyBaselineOffset` give the same baseline for SF
(its `hhea` line gap is 0), so the cause is not the line-box rule; no source rule was found, and the port is not nudged.

**Wrong-screen guard.** One earlier capture of `new` showed Today instead of the sheet (branch run 50395991133, 65 %). That run printed
no warning, and its native capture took 27.6 s against 13 to 17 s for the others, so the sheet was not on screen when the frame
settled; the cause in the app was not found. The iOS driver now checks each capture of either app against the screen's `expect`
labels (`rewrite-anything.ios.config.json`: labels no planted defect changes), opens the screen once more on a miss and fails the
capture on a second miss, keeping the accessibility tree of each attempt next to the frame. In 50425916771 every capture (reference,
noise floor and port) passed it on the first read.

### Planted defects on iOS (branch run 50425929052)

| Defect | Screen | Result | Ink |
|---|---|---|---|
| d1 summary percent | today | caught | 98.65 % |
| d2 habit name | today | caught | 98.25 % |
| d3 tile gap | today | caught | 84.04 % |
| d4 week selection | today | caught | 87.70 % |
| d5 FAB icon | today | caught | 96.52 % |
| d6 bar colour | stats | not run (stats is not covered on iOS) | - |
| d7 streak order | stats | not run | - |
| d8 best streak | habit | **missed** | 99.47 % |
| d9 heatmap title | habit | caught | 99.43 % |
| d10 goal default | new | other finding only | 99.49 % |
| d11 colour order | new | caught | 98.22 % |
| d12 best streak off by one | habit | caught (frame check: "2" instead of "3") | 99.38 % |

**8 of 10 caught** (2 not run). d8 changes no pixel on this seed (current and best streak are both 3), so it says nothing about the
judge. d12, the visible variant of the same wrong-number bug, was registered before it ran (`PREREG-IOS.md`, amendment 2) and is
caught. Only habit passes faithfully, so d8, d9 and d12 are the defects that show the judge separating a defect from a pass; the
catches on today and new count less, because those screens are not passing faithfully either.

Rules for iOS: [`mappings/ios-rules.md`](../mappings/ios-rules.md) and [`mappings/ios-original.md`](../mappings/ios-original.md).

