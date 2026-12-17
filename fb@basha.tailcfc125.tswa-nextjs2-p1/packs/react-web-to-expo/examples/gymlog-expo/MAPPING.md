# gymlog-expo: mapping

Port of [training-gear/gymlog-react](https://github.com/training-gear/gymlog-react) at `b729f3364bbb9dd747f444395d0470811fa3ecca` (MIT), built with `vite build --mode mock` (the in-memory mock API, a yellow "Mock mode" banner). Five of its routes, one screen each, written against the web capture only (`gate/` and `proof/gymlog`): `/` (`app/index.tsx`), `/workouts`, `/workouts/:id`, `/records`, `/lessons`. Layout numbers come from `src/index.css` of the original (padding 16, gap 10, card padding 14 + border 1, line-height 1.5, 16/14/12 px type), not from any phone capture. React Native has no margin collapsing, so each block carries the collapsed gap as its `marginTop`.

| Original | Port | Why |
|---|---|---|
| `<header class="topbar">` flex, gap 16, wraps | row, `flexWrap`, `columnGap` and `rowGap` 16, nav `flexGrow: 1` with auto basis | the nav wraps below the brand at 384 dp in both |
| mock API with a 400 ms delay | static data in `src/data.ts`, no delay | the gate waits 1.5 s |
| `toLocaleString()` weights, `formatDate` | `src/data.ts` (`kg`, `formatDate`), "kg" after a no-break space | Hermes locale data differs; the original's `.weight` is `nowrap` |
| exercise card buttons squeezed by `min-content` | explicit widths 70 and 39 | Yoga has no automatic minimum size; the original's "Done" wraps onto two lines |
| `<strong>name</strong> <span class="muscle">TAG</span>` (6 px side padding) | one `Text`: the name in bold, then a nested `Text` with the background and two no-break spaces on each side | `text.02`, `text.11`. Changed after the verdict run: the first port used a `View` row with two `Text`, which kept the tag beside a name the web wraps (21 dp) |
| `✕` glyph inside a button named by `aria-label` | two rotated bars | a Text next to the button's own name would be a second text |
| `<select>` | read-only `TextInput` with the selected option as placeholder | the accessibility tree calls a select a text box without a name |

Not ported: the lesson pages (`/lessons/:slug`), the 404 page, the kg/lb toggle behaviour, adding and deleting, paging, loading and error states, dark mode.

Two layout decisions that rest on the text engines, not on the original's CSS: the header is written as its two lines (a wrap that fits to the last 0.1 dp is not stable across text engines), and the workout rows use `columnGap: 4` instead of 8 (the first row is 321.7 of 322 dp wide on the web; the gap only decides when the row wraps, `justifyContent: space-between` places the items, so nothing moves).
