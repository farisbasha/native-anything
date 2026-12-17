---
when: phase=port|fix, mode=app
level: must
check: `rwa web compare` prints no `relation`, `position` or `order` finding for the state
evidence: packs/react-web-to-expo/proof/gymlog/README.md
---
# Stacking and rows: reproduce the arrangement the source asks for

Web block flow stacks children vertically, and a React Native `View` also defaults to a column. The trap is `display: flex`: on the web it lays children in a row by default, so a `View` for it needs `flexDirection: 'row'`. Decide from the web tree, not from memory of the CSS.
Evidence: fifth sample (gymlog): [README](../proof/gymlog/README.md), where the exercise name and its muscle tag drifted a row apart. `stack.06` and `stack.07`: sixth sample (guarita-log), [web tree of new-shift](../proof/guarita-log/run/web-a/new-shift.tree.json), [log](../examples/guarita-log-expo/PORT-LOG.md) points 5, 6, 8. `stack.08`: the gymlog port's `Page` and the [ScrollView](https://reactnative.dev/docs/scrollview) reference.

| id | Web | Expo | Why |
|---|---|---|---|
| stack.01 | Block children (no `display: flex` or `grid` on the parent) | A `View` with no `flexDirection` | Block elements stack: that is the default column. Adding `flexDirection: 'row'` puts a title and a subtitle side by side (a `relation` finding). |
| stack.02 | `display: flex` with no `flex-direction` | `flexDirection: 'row'` (plus `flexWrap`, `gap`, `alignItems`, `justifyContent` as computed) | Flex is a row on the web. Read `flex-direction`, `flex-wrap` and `gap` from the computed style, not from the shorthand. |
| stack.03 | A row that wraps (`flex-wrap: wrap`, inline content) | `flexWrap: 'wrap'` with every item's width from the source and the platform rules (`form.10`, `tw.*`), so the lines break where the web's do | A wrap is decided by widths: a few dp per item move an item to the other line, and everything after it (seventh sample, `form.10`). Check the lines against the capture; when they differ, find the width that is wrong instead of forcing the arrangement. |
| stack.04 | `label { display: grid }` around a text and an input | A `View` column: `Text` above the `TextInput` | A grid label with one column stacks its text and its input. A row (`label.inline`) is `flexDirection: 'row'`. |
| stack.05 | A gap from `gap`, margins or padding | The same numbers in dp, from the source CSS (1 CSS px = 1 dp) | The compare allows 8 dp by edge. Two rows each 5 dp off add up: measure the distance between neighbours, not only the first. |
| stack.06 | A box that shrinks to its content (`items-center` on the parent, `inline-block`, `width: fit-content`) next to children with `w-full` | `alignItems: 'center'` on the parent, no width on the box, `alignSelf: 'stretch'` on each `w-full` child; a fixed `width` from the `rect` when the width comes from an intrinsic size | A column `View` stretches its children by default, so the same box becomes full width. Sixth sample: the card, the list and the button box are as wide as their widest child. |
| stack.07 | An inline-block (`textarea`, `input`, `img`) alone in a block | The wrapper is the child plus the space below the baseline of the block's own line: the font's descent plus half of (line height - ascent - descent), from the block's font size and line height (Roboto 16 px at 24 px: about 6.5 dp, drawn as 7) | The block also holds the line's descender space: a 96 dp textarea sits in a 103 dp `div` (sixth sample), and everything below moves by 7 dp. |
| stack.08 | A page whose content is taller than the screen (`doc.h` above `viewport.h` in the tree's `meta`, or `overflow: auto` on an element) | A `ScrollView` around what scrolls on the web; what is `sticky` or `fixed` outside it. `contentContainerStyle` takes the padding; `flexGrow: 1` for `min-h-screen` | A plain `View` cuts the content off. Only one vertical `ScrollView` per screen, the one the web scrolls. |
