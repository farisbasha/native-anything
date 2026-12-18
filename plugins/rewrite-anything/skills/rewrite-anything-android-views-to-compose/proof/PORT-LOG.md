# Port log: android-views-to-compose

A summary for the checker. The full log, every iteration with its run ids and measurements, is
[examples/minimal-todo-compose/PORT-LOG.md](../../../examples/minimal-todo-compose/PORT-LOG.md).

## What I read

- The original at its pinned commit: the XML layouts (`fragment_add_to_do.xml`, `list_circle_try.xml`, `activity_main.xml`), the
  styles and themes, and the Java of its activities and fragments (`MainFragment.onActivityResult`, the add/edit fragment's
  `onViewCreated`, `SettingsFragment`).
- AOSP `android-14.0.0_r1`: `LinearLayout.measureVertical` / `measureHorizontal` / `layoutHorizontal`, `Editor` (`shouldRenderCursor`,
  `shouldBlink`, `makeBlink`, `onWindowFocusChanged`), `InsetsSource.dump`, `Gravity`, the platform `themes.xml` (`backgroundDimAmount`).
- appcompat-v7 23.1.0 sources and resources: `SwitchCompat` (`onMeasure`, `onLayout`, `draw`, `getThumbScrollRange`),
  `abc_edit_text_material` (an `<inset>`), the switch and text-field 9-patches, `spinner_background_material`, `colorControlNormal`.
- design 23.1.0 sources: `TextInputLayout` and `CollapsingTextHelper`, `FloatingActionButton`.
- MaterialDateTimePicker 1.5.1 (the date dialog) and MaterialSpinner 1.1 (the snooze spinner): their layouts and dimensions.

## Log

- The first port was a static replica: geometry copied from captures and accessibility frames placed at measured coordinates.
  It reached 15 of 16 screens and does not count (amendment 1, #383). The port was rewritten from XML values and platform rules.
- First complete run of the rewritten port, kept as it is: 5 of 16 screens, 7 of 26 flow checkpoints (50024969444 and its dark rerun).
- Text: XML text sizes are whole pixels (`getDimensionPixelSize`), and a TextView without `textColor` uses `textColorSecondary`. A
  focused `EditText` draws its caret by `Editor`'s draw-time rule, and the blink restarts when the window regains focus. → text.01, text.12, text.11.
- Text fields: `TextInputLayout` is the labelled node and `CollapsingTextHelper` places the hints. An `EditText` scrolls to its
  gravity. `abc_edit_text_material`'s insets are truncated pixels (`getDimensionPixelOffset`): 4 dp is 10 px, not 10.5. → text.10, text.13, text.14, layout.18.
- Layout: `LinearLayout` weight shares are handed out in order, each truncated. Margins sit outside the weights. A horizontal row centres with
  integer division (Compose rounds half up: 1 px). Rows are baseline-aligned by default. → layout.01, layout.11, layout.16, layout.17, layout.12.
- Keyboard and window: the same `toggleSoftInput(SHOW_FORCED)` / `hideSoftInputFromWindow` calls at the same moments, and the soft-input
  mode per screen. The date picker is its own dialog window: focus, keyboard and the 0.6 dim go with it. → layout.13, layout.14, layout.15, widgets.10.
- Widgets: `SwitchCompat` geometry with the thumb's optical insets, including `onLayout`'s shift (thumb 9 px and track 12 px off
  before). Popup and dialog elevation is 16 dp. Overlapping accessible views become Views. Clickables keep their own size. → widgets.14, widgets.06, widgets.11, widgets.17, widgets.18.
- Flows: a blinking cursor was captured at a random phase on both sides (#441, fixed by #463). The original's list window sometimes
  rests under the status bar after an edit (settle #466; A/A shows it varies, amendment 4).
- Iterations 12 and 13: 16 of 16 screens and 24 of 24 judgeable checkpoints in both. Planted defects: 9 of 10 caught.

## Turned into rules

Every rule in `mappings/` came out of this log, with its evidence in the rule's row:

- text: text.01, text.02, text.03, text.04, text.05, text.06, text.07, text.08, text.09, text.10, text.11, text.12, text.13, text.14
- layout: layout.01, layout.02, layout.03, layout.04, layout.05, layout.06, layout.07, layout.08, layout.09, layout.10, layout.11,
  layout.12, layout.13, layout.14, layout.15, layout.16, layout.17, layout.18
- widgets: widgets.01, widgets.02, widgets.03, widgets.04, widgets.05, widgets.06, widgets.07, widgets.08, widgets.09, widgets.10,
  widgets.11, widgets.12, widgets.13, widgets.14, widgets.15, widgets.16, widgets.17, widgets.18
