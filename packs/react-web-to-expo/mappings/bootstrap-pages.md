---
when: phase=port|fix, mode=app
level: should
check: review
evidence: packs/react-web-to-expo/examples/notes-expo
---
# React Bootstrap pages to Expo (second sample: react-bootstrap on a phone)

Measured on [notes-expo](../examples/notes-expo) against Chrome with the phone's own system font (Roboto) at 384 dp wide.

| id | Web | Expo | Why |
|---|---|---|---|
| layout.11 | `Container`, `Row`, `Col` | `View` with 12 dp side padding; `Row` is a row with -12 dp horizontal margins, `Col` has 12 dp padding and `flex: 1` unless auto-sized | Bootstrap's gutter is 1.5rem split in two. The compare matched positions within 1.8 dp. |
| layout.12 | `<h1>` with `calc(1.375rem + 1.5vw)` | `fontSize: 27.76` at this width | Read the computed size from the web tree, as with any clamp. |
| layout.13 | `Button` | `Pressable` row, 6 dp vertical, 12 dp horizontal padding, 1 dp border, radius 6, 24 dp line height = 38 dp high | Box size matched within 7.6 %. |
| layout.14 | `<label>` above a field | `Text` with `alignSelf: 'flex-start'` | A React Native `Text` in a column stretches to the column; a web label is only as wide as its text, and the compare reports the stretched text as one merged item. |
| layout.15 | `react-select` | A `View` with chips, a `TextInput`, a separator and a chevron image | No port exists; the sample draws it by hand (`TagSelect.tsx`). The chevron is a small generated PNG: an SVG would need a package. |
| layout.16 | `react-markdown` | A small renderer for paragraphs, headings, lists, bold, italic, code, links | The sample's test note is one paragraph; the renderer is a documented stand-in, not a port of the library. |
| layout.17 | Web fonts: `system-ui` | The phone's Roboto | On a Linux box without Roboto the web falls back to Noto Sans. Against the phone, the Noto capture measured up to 7 % in text size and 3.6 dp in position (Roboto: 3 % in text size; both inside the floor); the proof uses the phone's own `Roboto-Regular.ttf`, loaded into Chrome through a fontconfig file, so the floor is not spent on a font difference. |
