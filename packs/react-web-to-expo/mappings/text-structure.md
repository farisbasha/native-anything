---
when: phase=port|fix, mode=app
level: must
check: `rwa web compare` prints no `missing`, `extra` or `text` finding for the state
evidence: packs/react-web-to-expo/proof/gymlog/README.md
---
# Text structure: one web text node is one React Native Text

Keep the web's text-node structure. Block elements are separate texts, an inline run is one text with nested spans.
The web tree tells you which: an item with `inlineRun: true` and `spans` is a run; its inline children carry `spanOf`; every other text item is a block of its own.
Evidence: fifth sample (gymlog), [README](../proof/gymlog/README.md), and the `inline-runs` fixture of the web driver tests.

| id | Web | Expo | Why |
|---|---|---|---|
| text.01 | Two block elements (`div`, `p`, `h3`, `li`, a flex or grid item): "Overhead Press" and "SHOULDERS" | Two `Text`, never one string with both | The compare matches texts by content. One `Text` holding both is a `missing` for each web text plus an `extra`. |
| text.02 | Inline siblings in one block (`<strong>Title</strong> <span class="muted">desc</span>`) | One `Text` with a nested `Text` per run (`<T><T style={bold}>Title</T><T style={muted}> desc</T></T>`) | One line of flowing text that wraps together. Two sibling `Text` in a row cannot wrap as one, and one flat string loses the colours (`color` and `span` findings). |
| text.03 | A flex or grid container's children (`display: flex`, `grid`, `inline-flex`) | One `Text` per child, in a `View` | CSS blockifies flex and grid items, so each child is its own box even when it is a `span`. Check the web tree: no `spanOf` means separate. |
| text.04 | `<span>` inside a text, `display: inline-block` (a badge, a tag) | A `Text` with its own style inside a `View` row | An inline-block is an atom, not part of the run: the driver lists it as its own text. See `stack.03` for where it wraps. |
| text.05 | Text of a link or button | The `Text` inside the `Pressable`, the same split as the rules above | The control's name is checked as a whole; the inner texts are part of it. Do not copy the name into a separate visible `Text`. |
| text.06 | A string the web draws once | One string in the port | No invented texts: nothing the web does not draw (a label for a placeholder, a section title, a count). `extra` names it. |
