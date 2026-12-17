# Proof

[`proof-report.v0.json`](proof-report.v0.json) (schema v0) is the proof report of the Streaks port from Flutter to Expo
([`examples/streaks-expo`](../../../examples/streaks-expo)), produced by the hosted workflow
[`android-proof.yml`](../../../.github/workflows/android-proof.yml): GitHub run 49916363186 (`ubuntu-latest`, Android emulator
API 34 `google_apis` x86_64, profile `pixel_6`, light, Flutter 3.50.3, Expo SDK 58). Original: `lenivalestevao/flutter-habit-tracker`
at `1a7bcfa`, built in the job from `examples/streaks-expo/original/` (three behaviour-preserving patches, listed in its `MAPPING.md`).

**This is an emulator capture, not a phone.** Numbers are never mixed with physical-device numbers.

| Screen | Verdict | Ink match | Frames matched / missing | Worst frame offset | Noise floor (original vs itself) |
|---|---|---|---|---|---|
| today | pass | 99.14 % | 17 / 0 | 0.0 dp | 100 %, 0 px² cluster |
| stats | pass | 99.08 % | 8 / 0 | 0.0 dp | 100 %, 0 px² cluster |
| habit | pass | 99.06 % | 8 / 0 | 0.0 dp | 100 %, 0 px² cluster |

**3 of the application's 4 screens pass (the line is 98.5 % ink). Not covered:** the `new` habit bottom sheet (modal sheet over Today
with a focused text field and a blinking caret). Its first draft failed (ink 9.8 %, layout not matched) and was never tuned, so it
is **left out of the config and of any claim**. For that reason this run is not recorded in the proof ledger (a ledger run is all screens).
The pack stays `experimental`.

The first run on the emulator failed every screen (ink 71 to 86 %). What moved the numbers, in order, with the rule in
[`mappings/measured-on-emulator.md`](../mappings/measured-on-emulator.md):

1. Black strip under the app for the Android 14 and older system bar (a 62052 px² solid cluster on every screen).
2. Exact fractional text boxes (`height = size * lineHeight`), ListTile leading slot, strikethrough drawn as Roboto's strikeout.
3. FAB shadow fitted to the original's pixels (neither `elevation` nor the Flutter layers matched).
4. Measured sub-dp nudges on the Today screen: ink 96.4 % then 98.5 % then 99.1 %. The cause of the 1 to 2 px offsets is not known.

Reproduce: the command in [`examples/streaks-expo/MAPPING.md`](../../../examples/streaks-expo/MAPPING.md).
