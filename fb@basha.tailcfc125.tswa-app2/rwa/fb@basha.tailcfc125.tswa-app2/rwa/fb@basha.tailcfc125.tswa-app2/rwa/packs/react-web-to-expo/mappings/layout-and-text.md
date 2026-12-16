# Layout and text

How the web original's CSS maps to React Native styles, and what the compare run showed for each.
Measured on Expo SDK 58 (React Native 0.88) in Expo Go on a 1080x2408 phone at 450 dpi, against
headless Chrome emulating the same size in dp (384 wide). Numbers marked **calibrated** hold for that setup only.

## Box and type

| Web | Expo | Why |
|---|---|---|
| `div` with `display: flex` (row by default) | `View` (column by default) with `flexDirection: 'row'` where the CSS is a row | React Native stacks in a column unless told otherwise. A row turned into a column shows as a `relation` finding. |
| `clamp(34px, 5vw, 56px)`, `em`, `rem` | One number in dp, computed at the phone width | React Native has no viewport units. Read the computed size from the web capture (`style.fontSize` in the tree). |
| `line-height: 1.12` | `lineHeight: fontSize * 1.12` | React Native needs an absolute line height. Without it, rows come out a few dp taller than the web. |
| `font-weight: 800` or `900` | `fontWeight: '800'` | Android system fonts have no weight above bold, so 800 and 900 render as 700. Keep the web value in code. |
| `box-shadow` | `elevation` plus `shadow*` props | Android draws elevation; iOS draws the shadow props. Shadows are not compared. |
| Body `linear-gradient` | A solid colour | Page backgrounds are ignored by the compare. Use `expo-linear-gradient` if the gradient matters. |
| `gap` | `gap` | Supported in React Native. Use it instead of margins on children. |

## Text engines differ

- A string is about 5 % wider on the web in this sample (Chrome on macOS, PingFang) than on the phone.
  The compare judges position by edge: a text keeps its left, centre or right edge within 8 dp, so the
  centre shift of a wider string is not a finding. **Calibrated** on this sample only.
- A web paragraph fills its container width; a React Native `Text` in a column does too, but in a
  parent with `alignItems: 'flex-start'` it shrinks to the text. The compare measures the drawn ink,
  not the layout box, so neither case is a finding.

## Unicode icons

| Web | Expo | Why |
|---|---|---|
| `☀` (text presentation on the web) | `'☀︎'` | Android draws `☀` as a colour emoji. U+FE0E asks for the text glyph and the colour matches. |
| `↻`, `◇`, `✦` as icons | Keep the character | The fallback font differs per platform, so the glyph's ink size differs. The compare checks that the glyph exists and where it is, not its size. |

## Ruby text (pinyin above characters)

| Web | Expo | Why |
|---|---|---|
| `inline-flex` column-reverse spans inside a paragraph | A `View` per token (column) inside a row with `flexWrap: 'wrap'` | There is no inline-flex in React Native. Text without characters that need ruby stays one `Text`. |

## Not ported in the sample

`window.print()` and the print sheet, and CSS animations (confetti on a correct answer). Both are
outside what the structural check sees; list such gaps in `MAPPING.md`.

## Bootstrap pages (second sample: react-bootstrap on a phone)

Measured on [notes-expo](../examples/notes-expo) against Chrome with the phone's own system font (Roboto) at 384 dp wide.

| Web | Expo | Why |
|---|---|---|
| `Container`, `Row`, `Col` | `View` with 12 dp side padding; `Row` is a row with -12 dp horizontal margins, `Col` has 12 dp padding and `flex: 1` unless auto-sized | Bootstrap's gutter is 1.5rem split in two. The compare matched positions within 1.8 dp. |
| `<h1>` with `calc(1.375rem + 1.5vw)` | `fontSize: 27.76` at this width | Read the computed size from the web tree, as with any clamp. |
| `Button` | `Pressable` row, 6 dp vertical, 12 dp horizontal padding, 1 dp border, radius 6, 24 dp line height = 38 dp high | Box size matched within 7.6 %. |
| `<label>` above a field | `Text` with `alignSelf: 'flex-start'` | A React Native `Text` in a column stretches to the column; a web label is only as wide as its text, and the compare reports the stretched text as one merged item. |
| `react-select` | A `View` with chips, a `TextInput`, a separator and a chevron image | No port exists; the sample draws it by hand (`TagSelect.tsx`). The chevron is a small generated PNG: an SVG would need a package. |
| `react-markdown` | A small renderer for paragraphs, headings, lists, bold, italic, code, links | The sample's test note is one paragraph; the renderer is a documented stand-in, not a port of the library. |
| Web fonts: `system-ui` | The phone's Roboto | On a Linux box without Roboto the web falls back to Noto Sans. Against the phone, the Noto capture measured up to 7 % in text size and 3.6 dp in position (Roboto: 3 % in text size; both inside the floor); the proof uses the phone's own `Roboto-Regular.ttf`, loaded into Chrome through a fontconfig file, so the floor is not spent on a font difference. |
