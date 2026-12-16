# Proof

[`proof-report.v0.json`](proof-report.v0.json) (schema v0) is the proof report of the Streakly port to Flutter, produced by
the hosted workflow [`android-proof.yml`](../../../.github/workflows/android-proof.yml) with the noise floor on: GitHub run
49831479959 (`ubuntu-latest`, Android emulator API 34 `google_apis` x86_64, profile `pixel_6`, default animation scales, light
mode, Flutter 3.50.3, original = Streakly at commit 06649b9 built for x86_64).

**This is an emulator capture, not a phone.** Fonts, the rasteriser and the system bars differ from a physical device, so these
numbers are never mixed with the Compose numbers measured on the Galaxy A22 5G.

| Screen | Verdict | Ink match | Frames matched / missing | Worst frame offset |
|---|---|---|---|---|
| settings | fail | 91.9 % | 21 / 0 | 0.0 dp (21 of 21 within 2 dp) |
| new | close | 96.7 % | 69 / 0 | 0.0 dp (69 of 69 within 2 dp) |
| edit | close | 97.0 % | 69 / 0 | 0.0 dp (69 of 69 within 2 dp) |
| today | fail | 95.7 % | 43 / 0 | 6.8 dp (42 of 43 within 2 dp) |
| habit | fail | 95.4 % | 72 / 0 | 0.0 dp (72 of 72 within 2 dp) |

**0 of 5 screens pass (the line is 98.5 % ink); two are `close` (96.7 and 97.0 %).** The pack stays `experimental`. History of
this port on the emulator: first run 0 of 5 at 81.6 to 92.1 % with 8 to 34 elements missing per screen; now every element of
the original is found on every screen and 71 of 72 frames sit within 2 dp. What changed, all device-independent:

- Every `Txt` is its own accessibility element and a labelled Pressable keeps its child texts (RN lists both), so no element is
  missing any more.
- Text boxes and baselines come from Android itself (`textBox` channel: `StaticLayout` with RN's settings and
  `CustomLineHeightSpan`), also for emoji and symbols, whose fallback fonts grow the line; a text that arrived late no longer
  stays at Flutter's natural box (`Txt` listens for the answer).
- The calendar day cells, the header title box, row widths, the switch size and the hand-tuned header offset were wrong or
  device-specific and are fixed or removed.
- Boxes and text are painted on whole device pixels (`Box`, `Deco`, `Snapped`), as Yoga rounds them.

What is left, honestly: 1 px offsets from rounding ties (Flutter lays out in fractional dp, Yoga rounds each box), the gear glyph
on Today (our fallback font is wider: 29.7 dp against 22.9 dp, which is the one frame over 2 dp), the AppCompat switch drawn by
hand, and glyph rasterisation differences between Flutter's text renderer and Android's. They are port work, not tool work.

The original's noise floor with the default animation scales is 100 % on settings, new, edit and habit and 97.7 % on today (a
149 px cluster in the original against itself). With the animation scales at 0 the original was NOT stable: its Reanimated
staggered cards never finished drawing, three cold starts settled in three different states (the emulator script no longer
zeroes the scales). The structural comparison (`rwa web compare` on the accessibility trees) is not rerun here.

Status moves to `verified` only through the proof ledger (a hosted run that reproduces passing verdicts); see
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).
