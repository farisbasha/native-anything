# Proof

[`parity-report.v0.json`](parity-report.v0.json) (schema v0, `rwa report validate` says valid) is the proof report of the
Streakly port to Flutter, produced by the hosted workflow
[`android-proof.yml`](../../../.github/workflows/android-proof.yml): GitHub run 49796320289, `ubuntu-latest`, Android emulator
API 34 (`google_apis`, x86_64, profile `pixel_6`, animations off), light mode, Flutter 3.50.3, original = Streakly at commit
06649b9 built for x86_64.

**This is an emulator capture, not a phone.** Fonts, the rasteriser and the system bars differ from a physical device, so these
numbers are never mixed with the Compose numbers measured on the Galaxy A22 5G.

| Screen | Verdict | Ink match | Frames matched / missing | Worst frame offset |
|---|---|---|---|---|
| settings | fail | 81.6 % | 13 / 8 | 6.5 dp |
| new | fail | 90.3 % | 42 / 27 | 6.9 dp |
| edit | fail | 90.3 % | 42 / 27 | 6.9 dp |
| today | fail | 92.1 % | 9 / 34 | 214 dp (missing list items in the original capture) |
| habit | fail | 91.8 % | 55 / 17 | 232 dp |

**0 of 5 screens pass.** The pack stays `experimental`. What the run shows:

- The port builds for x86_64 on a hosted runner, installs, seeds, and renders all five screens (the first runs found two
  real port bugs, both fixed: a blank habit page from a stretched row in a scroll view, and a missing launch wait).
- Remaining differences are layout offsets of about 1 to 7 dp (header height, switch, row heights, the title text box) and the
  gear glyph. They are port work, not tool work.
- On the emulator the original itself is not stable: the noise run (run 49796411466, 3 captures per original state) shows
  settings, new and edit at 100 % against themselves, but today and habit as unstable (a list that loads after the first paint on a
  software-rendered emulator). That noise is not subtracted from the verdicts.
- The structural comparison (`rwa web compare` on the accessibility trees, same run) fails 5 of 5 states: Flutter and React Native
  expose different tree shapes (merged labels, stacked screens), so it is shown for information, not as a gate.

Status moves to `verified` only through the proof ledger (a hosted run that reproduces passing verdicts); see
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).
