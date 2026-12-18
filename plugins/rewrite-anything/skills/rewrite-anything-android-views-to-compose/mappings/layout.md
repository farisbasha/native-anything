---
when: phase=port|fix, mode=app, area=layout
level: must
check: rwa prove
evidence: examples/minimal-todo-compose/PORT-LOG.md
---
# Android Views to Compose: layout

Port each XML layout by reading what the View system computes, not by eyeballing a screenshot. Every rule here was measured on the
Minimal-Todo port (PORT-LOG iterations 1 and 2) with `snippets/align.mjs`.

| id | Android Views | Compose | Why |
|---|---|---|---|
| layout.01 | `LinearLayout` children with `layout_weight` and `0dp` | LinearLayout's own arithmetic (`snippets/LinearColumn.kt`): wrap_content children first; each weighted child gets (int)(weight x remaining / remaining weight), the rest carried on (`LinearLayout.measureVertical`) | Weighted layouts move when the window height changes (soft keyboard, its 47.2 dp bar with a hardware keyboard, a dialog that hides the keyboard). Fixed offsets matched one state and failed the other by 11.8 to 23.6 dp |
| layout.02 | `gravity="center"` on a weighted LinearLayout | centre the block in the computed child height | The title block moved half of the panel's growth (5.7 dp of 11.8) |
| layout.03 | `CoordinatorLayout` `layout_anchor` + `layout_anchorGravity="bottom|right"` | centre the FAB on the anchor's bottom-right corner, minus its margin | The first draft was 4.9 dp left and 7.2 dp high |
| layout.04 | a view's position | `Modifier.offset` for the frame, inner padding for the drawing | Moving a box to line up glyphs also moves its accessibility frame; `CANCEL`, `OK` and two fields went 9.9 to 14.5 dp off |
| layout.05 | `?android:attr/listPreferredItemHeight` | read it on the device: 64 dp on the API 34 emulator | It differs between themes and Android versions |
| layout.06 | `windowSoftInputMode` (default adjustResize behaviour for this app) and `imm.toggleSoftInput(SHOW_FORCED)` | request focus and `LocalSoftwareKeyboardController.show()` on the same screens | With a hardware keyboard only Android's keyboard bar appears, but it still resizes the window, so the port must show it on the same screens |
| layout.07 | resource qualifiers (`values-w270dp-h560dp`, `values-land`, `values-sw600dp`) | resolve every dimension for the device's configuration | MaterialDateTimePicker's header is 30 / 100 / 30 dp on a phone, not the 25 / 70 / 25 dp of `values/` |
| layout.09 | `gravity="center"` on a LinearLayout | integer centring: (space - content) / 2 rounded down | `Arrangement.Center` rounds to nearest: two rows came out 1 px low (PORT-LOG 11) |
| layout.08 | a theme set in `onCreate` after `setContentView`, or in a fragment's `onViewCreated` | port the colours the window actually shows | Minimal-Todo's add and edit screens stay dark below the toolbar in light mode: the manifest theme is dark and the fragment's `setTheme` comes too late for the window. Port the bug, do not fix it |
| layout.10 | a View with `gravity` | wrap the content unless the View's own size is fixed (match_parent, a dimension or a weight) | A centring box that always fills its parent put the overflow button at x 0 and pushed the picker's OK off the dialog |
| layout.11 | `layout_margin` on a weighted child | a fixed spacer outside the weight, not padding inside it | LinearLayout shares only what is left after margins; Compose padding is inside the weighted size (rows 9.5 to 21 dp off) |
| layout.12 | a horizontal LinearLayout (baselineAligned defaults to true) | `alignByBaseline` on its children; text helpers must report `FirstBaseline` | "@" between two fields and a label next to a spinner sit on the text baseline, not on the top |
| layout.13 | `windowSoftInputMode` absent | the system resizes a window with editable fields and pans the others; one Compose activity sets the mode per screen | the original's form shrinks with the keyboard bar while its list pans |
| layout.14 | `imm.toggleSoftInput(SHOW_FORCED)`, `hideSoftInputFromWindow` | the same calls at the same moments | the keyboard (and so the window's size) follows those calls, not focus alone |
| layout.15 | a deep link or route hook that opens a dialog (`view.post(performClick)`) | keep the original's order: the screen's own `onViewCreated` effects (focus, forced keyboard) first, then the dialog | opening the picker first left the keyboard forced on (18.87 % on the date screen) |
| layout.16 | `gravity="center"` / `center_vertical` in a horizontal `LinearLayout` | `ViewCenterVertically` (snippets/LinearColumn.kt): (space - child) / 2 with integer division, as `LinearLayout.layoutHorizontal` | Compose's `Alignment.CenterVertically` rounds half up: the Remind Me row sat 1 px low (949 vs 950 px) and edit-date 03 failed at 98.25 % ink (run 50082490267) |
| layout.17 | a horizontal `LinearLayout` with weighted `0dp` children | `LinearRow` (snippets/LinearColumn.kt): shares handed out in order, each (int)(weight * remaining / remaining weight), margins as fixed Spacers | Compose's `Row` weights put Remind Me 1 px right (70.5 vs 70.1 dp, run 50090878174) |
| layout.18 | an `<inset>` drawable (`abc_edit_text_material`: 4 / 10 / 4 / 7 dp) | insets in pixels as `InsetDrawable` reads them, `getDimensionPixelOffset` (truncated): 4 dp at 2.625 is 10 px | `4.dp` padding rounds to 11 px and a float 10.5 px blurs the glyphs: every EditText's text sat 1 px right (best shift -1 px, error 6.79 to 0.10, run 50090878174) |
