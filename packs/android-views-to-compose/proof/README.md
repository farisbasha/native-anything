# Proof

**Experimental. Not in the ledger: the dark appearance does not pass every screen reliably, so no ledger run was made.**

The pre-registered application is Minimal-Todo (Java, Support Library 23, targetSdk 23), ported to Compose in
[`examples/minimal-todo-compose`](../../../examples/minimal-todo-compose): 8 screens, light and dark
([PREREG](../../../examples/minimal-todo-compose/PREREG.md)). The numbers below come from hosted `android-proof.yml` runs on the lane branch
(`ubuntu-latest`, Android emulator API 34 `google_apis` x86_64, profile `pixel_2`, `emu_profile=pixel_2`). They are not from `main`.
These are **emulator captures**.

| Screen | Light, run 50009525925 | Dark, run 50009556985 |
|---|---|---|
| list (RecyclerView) | pass, ink 100 %, 11 / 11 frames | pass, 99.87 %, 11 / 11 |
| menu (overflow popup) | pass, 100 %, 2 / 2 | pass, 99.92 %, 2 / 2 |
| add (form) | pass, 99.46 %, 5 / 5 | **close**, 99.29 %, cluster 180 px² (caret phase, below) |
| edit (form) | pass, 99.10 %, 11 / 11 | pass, 99.10 %, 11 / 11 |
| date (library dialog) | pass, 99.59 %, 39 / 39 | pass, 99.57 %, 39 / 39 |
| settings (PreferenceFragment) | pass, 100 %, 4 / 4 | pass, 99.99 %, 4 / 4 |
| about | pass, 99.59 %, 7 / 7 | pass, 99.60 %, 7 / 7 |
| reminder | pass, 100 %, 5 / 5 | pass, 100 %, 5 / 5 |

**Light 8 of 8, dark 7 of 8: 15 of 16.** Every frame offset is 0 dp. Line: 98.5 % ink, clusters up to 150 px², frames within 2 dp,
with the default thresholds, no waiver, no mask and no flat colour.

## Why dark `add` fails, and why that is not fixed by a rerun

The focused title field of `add` and `edit` shows a blinking caret in the original. The port draws one the way `Editor` does: 2 dp,
colorAccent, 500 ms on and 500 ms off. The capture takes the first three identical frames, which does not control the blink phase. Counted
over every capture downloaded in this lane, the original's caret was visible in **1 of 40** captures of these two screens, the port's in
**2 of 6** since it has one. So the port's caret is visible at capture time far more often than the original's. Its timing differs as well
as its phase, cause not found. In run 50009556985 that put a 3 x 60 px caret in the port's `add` capture and none in the original's.
Rerunning until green would hide this, so the result stays as measured. Next steps: find why the original's caret is so rarely visible at
capture time, and add a phase-matched capture or comparison for blinking regions in the driver. The second is a judge change for its own
pull request.

## Planted defects (light run 50009525925, `defects: true`)

[defects.json](../../../examples/minimal-todo-compose/defects.json), fixed in the pre-registration. Each defect was built alone
(`RWA_DEFECT=<id>`), and only its screen was proved. The faithful build passed 8 of 8 in the same run.

| Defect | Screen | Result | Ink |
|---|---|---|---|
| d1 letter circle colour | list | caught: a 43 x 43 dp cluster on the circle | 97.24 % |
| d2 reminder time hidden | list | caught | 98.22 % |
| d3 rows 56 dp, not 64 | list | caught | 73.74 % |
| d4 FAB margin 24 dp, not 16 | list | caught | 97.40 % |
| d5 About above Settings | menu | caught: both frames 48 dp off | 99.35 % |
| d6 title hint "Name", not "Title" | add | **missed**: the screen passed | 99.11 % |
| d7 switch off on a to-do with a reminder | edit | caught | 97.19 % |
| d8 picker on the 15th, not the 14th | date | caught | 87.52 % |
| d9 Night mode summary of the other state | settings | **other finding only**: the screen failed (an element missing), but the finding does not name the summary | 99.94 % |
| d10 Remove button in the accent colour | reminder | caught | 39.07 % |

**8 of 10 caught.** The two that were not are recorded as such. A one-word change in a 14 sp label that is not an accessibility label
(d6) changes 0.35 % of the screen's ink. That is under the line, and neither check names it. The full table, with the evidence for each row,
is [defects-result.md](../../../examples/minimal-todo-compose/defects-result.md).

## Not covered

Scrolling below the first viewport, swipe to delete, drag to reorder, the snackbar, the time picker, the snooze spinner's open list,
notifications and alarms, rotation, font scale, the app's 11 translations, an `AlertDialog` (the application has none), a physical phone,
and any device other than this emulator profile.
