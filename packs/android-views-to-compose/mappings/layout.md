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
| layout.01 | `LinearLayout` children with `layout_weight` and `0dp` | arithmetic on the parent's height: remaining = parent - wrap_content children; each weighted child gets remaining * weight / sum | Weighted layouts move when the window height changes (soft keyboard, its 47.2 dp bar with a hardware keyboard, a dialog that hides the keyboard). Fixed offsets matched one state and failed the other by 11.8 to 23.6 dp |
| layout.02 | `gravity="center"` on a weighted LinearLayout | centre the block in the computed child height | The title block moved half of the panel's growth (5.7 dp of 11.8) |
| layout.03 | `CoordinatorLayout` `layout_anchor` + `layout_anchorGravity="bottom|right"` | centre the FAB on the anchor's bottom-right corner, minus its margin | The first draft was 4.9 dp left and 7.2 dp high |
| layout.04 | a view's position | `Modifier.offset` for the frame, inner padding for the drawing | Moving a box to line up glyphs also moves its accessibility frame; `CANCEL`, `OK` and two fields went 9.9 to 14.5 dp off |
| layout.05 | `?android:attr/listPreferredItemHeight` | read it on the device: 64 dp on the API 34 emulator | It differs between themes and Android versions |
| layout.06 | `windowSoftInputMode` (default adjustResize behaviour for this app) and `imm.toggleSoftInput(SHOW_FORCED)` | request focus and `LocalSoftwareKeyboardController.show()` on the same screens | With a hardware keyboard only Android's keyboard bar appears, but it still resizes the window, so the port must show it on the same screens |
| layout.07 | resource qualifiers (`values-w270dp-h560dp`, `values-land`, `values-sw600dp`) | resolve every dimension for the device's configuration | MaterialDateTimePicker's header is 30 / 100 / 30 dp on a phone, not the 25 / 70 / 25 dp of `values/` |
| layout.09 | `gravity="center"` on a LinearLayout | integer centring: (space - content) / 2 rounded down | `Arrangement.Center` rounds to nearest: two rows came out 1 px low (PORT-LOG 11) |
| layout.08 | a theme set in `onCreate` after `setContentView`, or in a fragment's `onViewCreated` | port the colours the window actually shows | Minimal-Todo's add and edit screens stay dark below the toolbar in light mode: the manifest theme is dark and the fragment's `setTheme` comes too late for the window. Port the bug, do not fix it |
