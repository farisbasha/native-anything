# Snippets

| File | What it is | When |
|---|---|---|
| [ViewText.kt](ViewText.kt) | A TextView's text in Compose: `StaticLayout` built and drawn the way `TextView` does (paint flags, `includeFontPadding`, vertical gravity on the final box, `lines`, ellipsize) | every `TextView`, `EditText` text and `Button` label. Change the package line |
| [LinearColumn.kt](LinearColumn.kt) | A vertical LinearLayout with LinearLayout's weight arithmetic | every `layout_weight` stack (rule layout.01) |
| [align.mjs](align.mjs) | For regions of the original's capture, the offset that moves the port's block onto it (least pixel difference) | after each `rwa prove` that fails on position: `node align.mjs .rewrite-anything/runs/<screen>/<n> title=16,38,80,28 ...` |

`ViewText` replaces Compose `Text`/`BasicText` only where the screen must match the original to the pixel; Compose's own paragraph
layout draws the same font with different line boxes. Fields stay real `BasicTextField`s (typing, focus, keyboard, accessibility),
with the text drawn by `ViewText` (see `mappings/forms-and-dialogs.md`).
