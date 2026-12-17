---
when: phase=port|fix, mode=app
level: must
check: `rwa web compare` prints no `missing`, `extra` or `text` finding for the state
evidence: packs/react-web-to-expo/proof/gymlog/README.md
---
# Text structure: one web text node is one React Native Text

Keep the web's text-node structure. Block elements are separate texts, an inline run is one text with nested spans.
The web tree tells you which: an item with `inlineRun: true` and `spans` is a run; its inline children carry `spanOf`; every other text item is a block of its own.
Evidence: fifth sample (gymlog), [README](../proof/gymlog/README.md), and the `inline-runs` fixture of the web driver tests. `text.07` and `text.08`: sixth sample (guarita-log), [web tree of home](../proof/guarita-log/run/web-a/home.tree.json), [log](../examples/guarita-log-expo/PORT-LOG.md) point 4. `text.09` and `text.10`: the [React Native Text](https://reactnative.dev/docs/text-style-props) reference.

| id | Web | Expo | Why |
|---|---|---|---|
| text.01 | Two block elements (`div`, `p`, `h3`, `li`, a flex or grid item): "Overhead Press" and "SHOULDERS" | Two `Text`, never one string with both | The compare matches texts by content. One `Text` holding both is a `missing` for each web text plus an `extra`. |
| text.02 | Inline siblings in one block (`<strong>Title</strong> <span class="muted">desc</span>`) | One `Text` with a nested `Text` per run (`<T><T style={bold}>Title</T><T style={muted}> desc</T></T>`) | One line of flowing text that wraps together. Two sibling `Text` in a row cannot wrap as one, and one flat string loses the colours (`color` and `span` findings). |
| text.03 | A flex or grid container's children (`display: flex`, `grid`, `inline-flex`) | One `Text` per child, in a `View` | CSS blockifies flex and grid items, so each child is its own box even when it is a `span`. Check the web tree: no `spanOf` means separate. |
| text.04 | `<span>` inside a text, `display: inline-block` (a badge, a tag) | A `Text` with its own style inside a `View` row | An inline-block is an atom, not part of the run: the driver lists it as its own text. See `stack.03` for where it wraps. |
| text.05 | Text of a link or button | The `Text` inside the `Pressable`, the same split as the rules above | The control's name is checked as a whole; the inner texts are part of it. Do not copy the name into a separate visible `Text`. |
| text.06 | A string the web draws once | One string in the port | No invented texts: nothing the web does not draw (a label for a placeholder, a section title, a count). `extra` names it. |
| text.07 | `text-transform: uppercase` (`uppercase` in Tailwind), `capitalize`, `lowercase` | The source string as written in the code, with `textTransform` set to the same value | The tree lists the source string, not the capitals you see. Typing the capitals into the string is a `text` finding; leaving `textTransform` out draws the wrong case. Sixth sample, home: "Passagem de Plantão" is drawn in capitals. |
| text.08 | `letter-spacing: 0.1em` (`tracking-widest`), `-0.025em` (`tracking-tight`) | `letterSpacing` in dp: em x font size (12 px x 0.1 = 1.2; 36 px x -0.025 = -0.9) | React Native has no em. A missing value changes the width of the text. |
| text.09 | `text-align: center` on a block | `textAlign: 'center'` on the `Text`, and the `Text` as wide as the web block | `alignItems: 'center'` on the parent centres the box, not the lines inside it: a two-line text stays left aligned. |
| text.10 | `text-decoration` (`line-through`, `underline`), also inherited from a parent or drawn by default on `<a>` | `textDecorationLine` on the `Text` | React Native inherits it only from a parent `Text`, never from a `View`, and draws no underline on links. |
| text.13 | An icon or emoji inside a title element (`<h1><span class="icon">📦</span><span>Inventory</span></h1>`) | One `Text` for the title with the icon as a nested `Text` (its own size and colour), not a separate `Text` beside it | The web lists the heading's text as one string with the icon in it ("📦 Inventory"). A separate `Text` is an `extra` text and the title reads differently: seven states of the eighth sample (run 50081006297). If the icon sits in a box of its own (`display: inline-flex` with a background), the same holds for the text; draw the box with a nested `Text` style, or check the web tree for two items before splitting. |
| text.11 | An inline element with padding and a background inside a text (a tag after a name) | A nested `Text` with the background, and no-break spaces (`\u00a0`) for the side padding: two at 12 px are 6 dp | A nested `Text` ignores padding. A `View` row with two `Text` cannot wrap as one line of text does, so a long name puts the tag on the wrong line (fifth sample, workout-detail, 21 dp). |
| text.12 | A string built from JSX pieces (`#{tag}`, `{done}/{total} tasks`) | The same pieces in the same `Text`, no space added | The browser draws adjacent text nodes with nothing between them, and the web driver reads them that way (it used to add a space: "# security" in the seventh sample's trees). |
