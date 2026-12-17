# Proof

Showcase run: 49985433958

[`proof-report.v0.json`](proof-report.v0.json) is the report of the ledger run on `main`: iOS (hosted macOS simulator, iOS 26.5,
Flutter 3.50.3, original = Streakly on React Native 0.88.1), light mode, all 5 screens pass (settings 100 %, new 99.96 %,
edit 99.95 %, today 99.91 %, habit 99.97 % ink). The pack claims iOS and Android, so it stays `experimental` until Android has a
passing ledger run as well (docs/proof-ledger.md, "More than one platform").

## Android (emulator, branch run, not in the ledger)

[`proof-report.v0.json`](proof-report.v0.json) (schema v0) is the proof report of the Streakly port to Flutter, produced by
the hosted workflow [`android-proof.yml`](../../../.github/workflows/android-proof.yml): GitHub run 49854046830 (`ubuntu-latest`,
Android emulator API 34 `google_apis` x86_64, profile `pixel_6`, default animation scales, light mode, Flutter 3.50.3, original =
Streakly at commit 06649b9 built for x86_64), branch `flutter2-rnview`, port built on `RNView` and `RNText`.

**This is an emulator capture, not a phone.** Fonts, the rasteriser and the system bars differ from a physical device, so these
numbers are never mixed with the Compose numbers measured on the Galaxy A22 5G.

| Screen | Verdict | Ink match | Frames matched / missing | Worst frame offset |
|---|---|---|---|---|
| settings | close | 97.4 % | 21 / 0 | 0.0 dp (21 of 21 within 2 dp) |
| new | pass | 99.62 % | 69 / 0 | 0.4 dp (69 of 69) |
| edit | pass | 99.33 % | 69 / 0 | 0.4 dp (69 of 69) |
| today | pass | 99.08 % | 43 / 0 | 0.0 dp (43 of 43) |
| habit | pass | 99.17 % | 72 / 0 | 0.4 dp (72 of 72) |

**4 of 5 screens pass (the line is 98.5 % ink); settings is `close` at 97.4 %.** The pack stays `experimental` until the ledger
holds a passing run. History of this port on the emulator, all device-independent changes: first run 0 of 5 at 81.6 to 92.1 %;
after text boxes from Android and whole-pixel painting 91.9 to 97.0 %; now 97.4 to 99.6 %. What moved the numbers:

- **`RNView`** (`snippets/rn_view.dart`): Yoga's float flexbox with Yoga's pixel rounding (offsets relative to the parent, sizes
  from unrounded absolute edges, text offsets down), replacing `Column` / `Row` / `Padding`. Every frame of every screen is now
  within 0.4 dp of the original (before: 1 to 1.6 dp drift down a page, 6.8 dp on the gear). Rules: `mappings/pixel-snapping.md`.
- **`RNText`** (`snippets/rn_text.dart`): text boxes and baselines from Android's `StaticLayout` (`textBox` channel); lines with
  emoji or symbols drawn by Android's own renderer (`renderText` channel), which fixed the gear (a colour emoji in Flutter's fallback,
  29.7 dp wide against 22.9 dp) and the roughly one pixel shift of every colour emoji: new 98.3 to 99.6, edit 98.0 to 99.3, today 96.5 to 99.1.
- The AppCompat switch is drawn with geometry measured from the original's pixels (14 dp track, 20 dp thumb, 46.5 x 31 dp).

What is left, honestly: **Latin text is drawn by Flutter and differs from Android's rasteriser by anti-aliased edge pixels** (same
glyph shapes and positions, 1.6 % more total ink, no drift along the line). Settings has the fewest ink pixels of the five screens and
mostly bold one-line text, so its 2.6 % mismatch stays under the line. Switching to the Skia backend (`EnableImpeller=false`) gave
the identical pixels. Drawing all text through Android's renderer would pass, but it stops being Flutter text (no selection, no
accessibility scaling), so it was not done. The noise floor was not rerun for this report; the previous run (49831479959) measured the
original at 100 % on settings, new, edit and habit and 97.7 % on today against itself.

Status moves to `verified` only through the proof ledger (a hosted run that reproduces passing verdicts); see
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).
