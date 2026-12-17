# Proof

[`proof-report.v0.json`](proof-report.v0.json) (schema v0) is the proof report of the Streakly port to Flutter on Android, the
artifact of the ledger run: [`android-proof.yml`](../../../.github/workflows/android-proof.yml), GitHub run 50029703965, dispatched
on `main` (`ubuntu-latest`, Android emulator API 34 `google_apis` x86_64, profile `pixel_6`, default animation scales, light mode,
Flutter 3.50.3, original = Streakly at commit 06649b9, React Native 0.88.1, built in the job for x86_64). Ledger entry
`expo-to-flutter/2026-12-17-50029703965`. The full-resolution captures are committed in
[`examples/streakly-flutter/proof-emulator/captures`](../../../examples/streakly-flutter/proof-emulator/captures) and re-judge to
the same numbers offline (`node scripts/trust/check-captures.mjs --set streakly-flutter-emulator-ledger`).

| Screen | Verdict | Ink match | Frames matched / missing | Worst frame offset |
|---|---|---|---|---|
| settings | pass | 99.66 % | 21 / 0 | 0.0 dp (21 of 21 within 2 dp) |
| new | pass | 99.47 % | 69 / 0 | 0.0 dp (69 of 69) |
| edit | pass | 99.67 % | 69 / 0 | 0.0 dp (69 of 69) |
| today | pass | 99.77 % | 43 / 0 | 0.0 dp (43 of 43) |
| habit | pass | 99.95 % | 72 / 0 | 0.0 dp (72 of 72) |

**5 of 5 screens pass at the default line (98.5 % ink, no threshold changed).** Largest diff cluster 0 px² on every screen. Noise
floor, measured on a branch run with the same original (50012450545, 3 captures per screen): 100 % ink on all five screens.

**iOS.** The same port is proved on the hosted iOS simulator: ledger run 49985433958 (main, light, 5 of 5, ink 99.91 to 100). That
entry is the `ios` surface; this report is the `android` surface and is compared only with Android entries.

**This is an emulator capture, not a phone.** Fonts, the rasteriser and the system bars differ from a physical device, so these
numbers are never mixed with the Compose numbers measured on the Galaxy A22 5G.

## History on the emulator

All changes are device-independent.

- First run: 0 of 5 at 81.6 to 92.1 %.
- Text boxes from Android, whole-pixel painting: 91.9 to 97.0 %.
- **`RNView`** (`snippets/rn_view.dart`): Yoga's float flexbox and pixel rounding replaced `Column` / `Row` / `Padding`, and every
  frame came within 0.4 dp. **`RNText`** (`snippets/rn_text.dart`) takes text boxes and baselines from Android's `StaticLayout`, and
  Android draws lines with emoji or symbols. Result: 4 of 5 (run 49854046830). Settings was `close` at 97.4 %, the others 99.08 to
  99.62 %.
- **Baseline rounding.** Settings was not anti-aliasing, as this README used to say. Each Flutter-drawn text block sat exactly 1 px
  off vertically, depending on its size: 13-14 sp low, 15-17 sp high, the same on all five screens. Glyph shapes and widths matched
  to the pixel. Moving only those text rows back in the captures gave Settings 99.57 %; the AppCompat switch accounted for 0.03.
  The cause is in SkParagraph: it draws a line's glyphs on its baseline rounded to a whole logical pixel, while
  `computeDistanceToActualBaseline` reports the baseline unrounded. `RNText` now shifts by the rounded value (rule in
  `mappings/text-and-fonts.md`, test `examples/streakly-flutter/test/baseline_test.dart`). The same run also measured every frame at
  0 dp, down from 0.4.
- React Native 0.88's `+0.001 pt` text-block rounding is iOS only, so it has no Android counterpart (`mappings/pixel-snapping.md`).

The earlier branch report (run 49854046830) and its captures stay in
[`examples/streakly-flutter/aa-captures`](../../../examples/streakly-flutter/aa-captures), because the research notes in
`docs/trust/` measured them.

## Not covered

- Dark mode on Android (light only here; iOS has a dark branch run).
- A physical Android phone; other densities than 2.625 px/dp; font scale other than 1.0.
- Latin text is still drawn by Flutter, not by Android. The remaining 0.05 to 0.53 % ink difference has not been analysed.
- Flows and interaction (the proof captures five static screens).

Status moves to `verified` only through the proof ledger (a hosted run that reproduces passing verdicts); see
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).
