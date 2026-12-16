---
when: phase=port|fix, mode=app
level: must
check: `rwa web compare` prints no `relation`, `position` or `order` finding for the state
evidence: packs/react-web-to-expo/proof/gymlog/README.md
---
# Stacking and rows: copy the arrangement the web tree shows

Web block flow stacks children vertically, and a React Native `View` also defaults to a column. The trap is `display: flex`: on the web it lays children in a row by default, so a `View` for it needs `flexDirection: 'row'`. Decide from the web tree, not from memory of the CSS.
Evidence: fifth sample (gymlog): [README](../proof/gymlog/README.md), where the exercise name and its muscle tag drifted a row apart.

| id | Web | Expo | Why |
|---|---|---|---|
| stack.01 | Block children (no `display: flex` or `grid` on the parent) | A `View` with no `flexDirection` | Block elements stack: that is the default column. Adding `flexDirection: 'row'` puts a title and a subtitle side by side (a `relation` finding). |
| stack.02 | `display: flex` with no `flex-direction` | `flexDirection: 'row'` (plus `flexWrap`, `gap`, `alignItems`, `justifyContent` as computed) | Flex is a row on the web. Read `flex-direction`, `flex-wrap` and `gap` from the computed style, not from the shorthand. |
| stack.03 | Items that the tree places at the same y (a row) or at the same x with increasing y (a stack) | `row` for the first, column for the second, whatever the CSS says | A wrap you cannot reproduce exactly (a tag that wraps at 200 dp on the web) is copied as the arrangement the web tree shows at the target width. Check each item's `rect` before you write the `View`. |
| stack.04 | `label { display: grid }` around a text and an input | A `View` column: `Text` above the `TextInput` | A grid label with one column stacks its text and its input. A row (`label.inline`) is `flexDirection: 'row'`. |
| stack.05 | A gap from `gap`, margins or padding | The same numbers in dp, from the tree's rects | The compare allows 8 dp by edge. Two rows each 5 dp off add up: measure the distance between neighbours, not only the first. |
