---
when: phase=port|fix, mode=app
level: should
check: review
evidence: packs/react-web-to-expo/examples/shiyi-expo/src
---
# Layout and text

How the web original's CSS maps to React Native styles, and what the compare run showed for each.
Measured on Expo SDK 58 (React Native 0.88) in Expo Go on a 1080x2408 phone at 450 dpi, against
headless Chrome emulating the same size in dp (384 wide). Numbers marked **calibrated** hold for that setup only.

## Box and type

| id | Web | Expo | Why |
|---|---|---|---|
| layout.01 | `div` with `display: flex` (row by default) | `View` (column by default) with `flexDirection: 'row'` where the CSS is a row | React Native stacks in a column unless told otherwise. A row turned into a column shows as a `relation` finding. |
| layout.02 | `clamp(34px, 5vw, 56px)`, `em`, `rem` | One number in dp, computed at the phone width | React Native has no viewport units. Compute it as the browser does at 384 dp: `5vw` is 19.2, so `clamp(34px, 5vw, 56px)` is 34. |
| layout.03 | `line-height: 1.12` | `lineHeight: fontSize * 1.12` | React Native needs an absolute line height. Without it, rows come out a few dp taller than the web. |
| layout.04 | `font-weight: 800` or `900` | `fontWeight: '800'` | Android system fonts have no weight above bold, so 800 and 900 render as 700. Keep the web value in code. |
| layout.05 | `box-shadow` | `elevation` plus `shadow*` props | Android draws elevation; iOS draws the shadow props. Shadows are not compared. |
| layout.06 | Body `linear-gradient` | A solid colour | Page backgrounds are ignored by the compare. Use `expo-linear-gradient` if the gradient matters. |
| layout.07 | `gap` | `gap` | Supported in React Native. Use it instead of margins on children. |

## Text engines differ

- A string is about 5 % wider on the web in this sample (Chrome on macOS, PingFang) than on the phone.
  The compare judges position by edge: a text keeps its left, centre or right edge within 8 dp, so the
  centre shift of a wider string is not a finding. **Calibrated** on this sample only.
- A web paragraph fills its container width; a React Native `Text` in a column does too, but in a
  parent with `alignItems: 'flex-start'` it shrinks to the text. The compare measures the drawn ink,
  not the layout box, so neither case is a finding.

## Unicode icons

| id | Web | Expo | Why |
|---|---|---|---|
| layout.08 | `☀` (text presentation on the web) | `'☀︎'` | Android draws `☀` as a colour emoji. U+FE0E asks for the text glyph and the colour matches. |
| layout.09 | `↻`, `◇`, `✦` as icons | Keep the character | The fallback font differs per platform, so the glyph's ink size differs. The compare checks that the glyph exists and where it is, not its size. |

## Ruby text (pinyin above characters)

| id | Web | Expo | Why |
|---|---|---|---|
| layout.10 | `inline-flex` column-reverse spans inside a paragraph | A `View` per token (column) inside a row with `flexWrap: 'wrap'` | There is no inline-flex in React Native. Text without characters that need ruby stays one `Text`. |

## Not ported in the sample

`window.print()` and the print sheet, and CSS animations (confetti on a correct answer). Both are
outside what the structural check sees; list such gaps in `MAPPING.md`.
