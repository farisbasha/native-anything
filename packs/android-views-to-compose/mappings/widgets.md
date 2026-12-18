---
when: phase=port|fix, mode=app, area=widgets|lists|forms|dialogs
level: should
check: rwa prove
evidence: examples/minimal-todo-compose/PORT-LOG.md
---
# Android Views to Compose: widgets, lists, forms, dialogs

Material Compose components are drawn by Compose and do not look like the Support Library or MDC widgets of an old app. For a screen
that must look the same, draw the original's own drawables (copy them from the app and from the library's AAR, Apache-2.0 for the
Support Library) and keep real Compose behaviour (focus, input, semantics) underneath.

| id | Android Views | Compose | Why |
|---|---|---|---|
| widgets.01 | `RecyclerView` + `LinearLayoutManager` with a fixed row layout | `Column` of rows for the first viewport, `LazyColumn` when it scrolls; the row = the item XML ported | The row XML decides every offset; the RecyclerView adds nothing to a static list |
| widgets.02 | `ImageView` with a PNG or vector resource | copy the resource, draw it with `ContextCompat.getDrawable` (`Drawn` in the sample) | the same pixels, the same density bucket |
| widgets.03 | `EditText` | `BasicTextField` for input, its text drawn with `ViewText`; the underline as a plain rectangle (`abc_edit_text_material`: 4 dp inset left and right, 7 dp from the bottom, 2 dp colorAccent when focused, 1 dp otherwise) | The 9-patch drawn over the whole field put the line 3 px low and 8 dp too wide |
| widgets.04 | `SwitchCompat` (appcompat 23) | the Support Library's track and thumb 9-patches; thumb tinted with MULTIPLY, off track `colorForeground` at 30 %, on track colorAccent at 30 % | Compose `Switch` is a different shape and size; SRC_IN turns the thumb's built-in shadow into a glow (PORT-LOG 13) |
| widgets.05 | `FloatingActionButton` (design 23) | 56 dp circle, 6 dp elevation shadow, the icon scaled to 24 dp and centred | `design_fab_content_size` scales any icon, also an 18 dp PNG, to 24 dp (PORT-LOG 12) |
| widgets.06 | Toolbar overflow menu (`showOverflowMenu`) | a popup box at the toolbar's top right with 48 dp rows, each item's text frame as wide as the popup minus 16 dp padding each side | the light popup is #FAFAFA, the dark one #303030 (measured); its elevation is `floating_window_z`, 16 dp, not 8: at 8 dp the shadow was half as long and the light menu failed on a 13,841 px² flat surface at 100 % ink |
| widgets.07 | `PreferenceFragment` with a `CheckBoxPreference` | a row with title, summary and the Support Library's check box drawable on the right | the unchecked box is #AAAAAA in the light theme (measured) |
| widgets.08 | a third-party `DialogFragment` that draws itself on a canvas (MaterialDateTimePicker `MonthView`) | port its `onDraw` with its integer arithmetic (pixel sizes from `getDimensionPixelSize`, `int` division) | The month grid matched with zero error on the first run; the accessibility tree has one node per day ("01 March 2030"), add them at the same cells |
| widgets.09 | `TextDrawable.buildRound` letter circles | `drawOval` + `drawText` centred with `(descent + ascent) / 2`, text size = min(width, height) / 2 | the same anti-aliased edge and baseline |
| widgets.10 | a dialog's scrim and window | black at 60 % over the window; the dialog box with a 16 dp elevation shadow (`windowElevation` = `floating_window_z`) and 2 dp corners | measured on the date picker: without the shadow, a 672 px² flat surface around it failed the screen at 99.6 % ink |
| widgets.11 | accessible views that overlap (negative margins, a labelled container over its children) | first try to reproduce the overlap with the same view nesting; where Compose cannot (it reports only the uncovered part of overlapping semantics siblings and drops covered ones), expose those nodes as plain `View`s in an `AndroidView` at the frames the ported layout computes, covering no other labelled node | The point is that the port's accessibility tree holds the same nodes as the original, for screen readers, not that it satisfies the frame check: a frame copied from the original's capture proves nothing about the port's layout. |
| widgets.12 | a third-party spinner (MaterialSpinner 1.1) | its text, a 1 dp line over the whole weighted width and its own drawn arrow | the accessibility node is only the text; the line and arrow are drawn by the view (PORT-LOG 14) |
| widgets.13 | `TextInputLayout` with an `EditText` | the TextInputLayout is the labelled node (full width, its padding inside); an empty EditText inside it reports nothing; a filled one reports its text | the port labelled the inner field: frames 64 dp off, "Title" missing on the edit screen |
| widgets.14 | `SwitchCompat` size and thumb | height = max(empty text line + padding, thumb height); switch width = 2 thumbs (without padding) + max(track padding, thumb optical insets); travel = width - thumb - track padding - optical insets; in `onLayout` the box ends at width - paddingRight - (right inset - track padding) and starts at that end - switch width + both inset excesses (appcompat-v7 23.1.0 sources, not platform `Switch`) | 43 dp instead of 35.4, then the thumb 10 px too far right until the optical insets were counted; then thumb 9 px left and track 12 px long (156-180 px² clusters on add/edit) until `onLayout`'s inset shift was ported |
| widgets.15 | a Spinner subclass that replaces its background in its constructor (MaterialSpinner) | keep the padding the theme's spinner background gave it (paddingEnd 48 dp in Material) | the selected item is 48 dp narrower than the spinner |
| widgets.16 | `colorControlNormal` on API 21+ | the platform chain: `?android:textColorSecondary` = colorForeground at secondaryContentAlpha | not AppCompat's `#B3FFFFFF`; the spinner line came out too bright |
| widgets.17 | clickables and accessibility frames | zero minimum touch target at the root (`LocalViewConfiguration`) | Compose widens clickables to 48 dp in the accessibility tree; a View's frame is its own bounds |
| widgets.18 | an accessibility node inside a parent | clip its frame to the parent's bounds | a child with negative margins reports only the part inside its parent (the picker's day) |

