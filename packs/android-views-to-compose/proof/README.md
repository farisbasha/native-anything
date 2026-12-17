# Proof

**Experimental. No ledger run.** Reports: [proof-report.v0.json](proof-report.v0.json) (light), [proof-report.dark.v0.json](proof-report.dark.v0.json); notes: [PREREG.md](PREREG.md), [PORT-LOG.md](PORT-LOG.md), [DEFECTS.md](DEFECTS.md).

> **The earlier 15 of 16 does not count.** It came from a first version of the port that was a static visual replica: no behaviour,
> geometry tuned to one device, and accessibility frames placed at coordinates read from the original's captures. That is copying the
> answer, not porting. Those runs (50009525925, 50009556985) and their numbers are not evidence. See the pre-registration's
> [amendment 1](../../../examples/minimal-todo-compose/PREREG.md#amendment-1-17-december-2026-before-any-run-of-the-rewritten-port).

The port was rewritten: layout from the original's XML and resource values through Compose layout, the platform rules named in
`mappings/`, and real behaviour (navigation, add, edit, save, date picker, menu, settings) checked with four Maestro flows.
## Results of the rewritten port

Hosted Android emulator (API 34 `google_apis` x86_64, `pixel_2`), the original built from its pinned source, light and dark. The bar
(PREREG.md): every screen and every judgeable flow checkpoint passes, in two runs.

| Run | Screens | Judgeable flow checkpoints | Excluded |
|---|---|---|---|
| first complete run (50024969444 and its dark rerun) | 5 of 16 | 7 of 26 | - |
| iteration 12 (50112801655 / 50112931527) | **16 of 16** | **24 of 24** | 1: edit-date 04, the original varies |
| iteration 13 (50120196169 / 50120366998) | **16 of 16** | **24 of 24** | 1: edit-date 04, the original varies |

Iterations 12 and 13 are the two counted runs, both taken after amendment 4. Iteration 11 (50105872014 / 50105982934) met the
same bar but ran before the exclusion was public, so it is supporting evidence only. Runs 12 and 13 used the measurement branch
`legacy-mobile/it9`: this port plus the Android capture of a focused field's cursor in its visible phase (#463, on main) and the
flow settle on system-bar insets (#466).

**Screens** (ink %, largest diff cluster px², element frames), iteration 13:

| Screen | Light | Dark |
|---|---|---|
| list | 99.99, 0, 11/11 | 99.87, 0, 11/11 |
| menu | 99.71, 0, 2/2 | 99.88, 0, 2/2 |
| add | 99.60, 27, 5/5 | 99.55, 27, 5/5 |
| edit | 99.62, 27, 11/11 | 99.57, 27, 11/11 |
| date | 99.74, 27, 39/39 | 99.69, 27, 39/39 |
| settings | 99.90, 0, 4/4 | 99.97, 0, 4/4 |
| about | 99.05, 19, 7/7 | 99.17, 19, 7/7 |
| reminder | 98.69, 0, 5/5 | 98.56, 0, 5/5 |

Iteration 12 has the same screen numbers. The worst element frame is 0 dp on every screen.

**Flows** (ink %), iteration 13, light / dark: about 01 99.05 / 99.17, 02 99.99 / 99.87; add 01 99.99 / 99.87, 02 99.60 / 99.55,
03 99.61 / 99.56; edit-date 01 99.60 / 99.56, 02 99.75 / 99.70, 03 99.44 / 99.39; settings 01 99.71 / 99.88, 02 99.90 / 99.97,
03 99.97 / 99.90, 04 99.87 / 99.99. Every step ran on both apps.

**Excluded: edit-date 04-list-updated, the original varies.** Run alone, the original lands at this checkpoint either with its list
window under the status bar or settled. A/A: light 2 of 4, dark 2 of 5 without the inset
([data](../../../examples/minimal-todo-compose/aa/edit-date-04.json), amendment 4, rule in `docs/flows.md`). It is still captured.
In iteration 12 the original landed without the inset in both appearances and the checkpoint failed. In iteration 13 the original
settled and the port matched it (99.99 / 99.87). Neither run counts it.

## Planted defects

Ten defects, pre-registered in [defects.json](../../../examples/minimal-todo-compose/defects.json). On the replica 8 of 10 were caught; that
does not count either. Defect d6 passed there because the replica's accessibility label was separate from the hint it drew (issue #382).
First re-run on the rewritten port, kept as recorded: hosted run 50078105796 (light, `defects=true`, 17 December 2026). Scored by `scripts/android-defects.mjs`
with the rule fixed before the run:

| Defect | Screen | What | Result | Ink | Evidence |
|---|---|---|---|---|---|
| d1-circle-colour | list | first letter circle in another Material colour | caught | 97.23 | diff cluster 8956 px² at 17,90 43x43 dp; diff cluster 152 px² at 36,113 5x5 dp; diff cluster 117 px² at 36,106 5x4 dp |
| d2-no-time | list | first reminder time not shown | caught | 98.22 | diff cluster 37 px² at 79,110 5x7 dp; diff cluster 29 px² at 79,99 5x7 dp; diff cluster 22 px² at 118,110 1x7 dp |
| d3-row-height | list | rows 56 dp instead of 64 dp | caught | 73.74 | diff cluster 8936 px² at 17,416 43x43 dp; diff cluster 5914 px² at 17,262 43x30 dp; diff cluster 5744 px² at 17,323 43x30 dp |
| d4-fab-margin | list | FAB 24 dp from the edges instead of 16 dp | caught | 97.32 | diff cluster 4148 px² at 347,643 48x53 dp; diff cluster 2458 px² at 332,628 45x40 dp; diff cluster 234 px² at 338,641 12x35 dp |
| d5-menu-order | menu | About above Settings | caught | 99.09 | 2 element(s) more than 2 pt off: "Settings" d=48.3, "About" d=47.699999999999996; diff cluster 22 px² at 275,51 1x8 dp; diff cluster 22 px² at 275,99 1x8 dp |
| d6-hint | add | title hint Name instead of Title | other finding only | 98.79 | 1 RN element(s) missing in the native hierarchy |
| d7-switch-off | edit | Remind me switch off on a to-do with a reminder | caught | 97.35 | diff cluster 1386 px² at 285,374 22x14 dp; diff cluster 731 px² at 277,371 14x19 dp; diff cluster 699 px² at 300,372 14x18 dp |
| d8-wrong-day | date | picker selects the 15th instead of the 14th | caught | 87.59 | diff cluster 4539 px² at 226,445 30x30 dp; diff cluster 4481 px² at 263,445 30x30 dp; diff cluster 2631 px² at 209,225 40x27 dp |
| d9-summary | settings | Night mode summary of the other state | other finding only | 99.84 | 1 RN element(s) missing in the native hierarchy |
| d10-remove-colour | reminder | Remove button in the accent colour | caught | 38.98 | diff cluster 130033 px² at 0,660 411x47 dp; diff cluster 115 px² at 190,681 5x6 dp; diff cluster 107 px² at 210,681 3x6 dp |

**8 of 10 caught.**

d6 and d9 do fail their screens, on the planted element itself (`prove.txt`): `MISS Title` with `Name` extra in the port, and
`MISS Night mode is off` with `Night mode is on` extra. They are scored "other finding only" because the frame comparator's reason
line does not name the missing label, and a catch needs a reason that names it. They are not reclassified (#382).

Second run on the final port (iteration 13 light, 50120196169, `defects=true`, after #455 named the missing elements in the reason
line). Same rule, fixed before the run:

| Defect | Screen | What | Result | Ink | Evidence |
|---|---|---|---|---|---|
| d1-circle-colour | list | first letter circle in another Material colour | caught | 97.23 | diff cluster 8956 px² at 17,90 43x43 dp; diff cluster 152 px² at 36,113 5x5 dp; diff cluster 117 px² at 36,106 5x4 dp |
| d2-no-time | list | first reminder time not shown | caught | 98.22 | 1 RN element(s) missing in the native hierarchy: "Mar 14, 2030  6:30 PM"; diff cluster 37 px² at 79,110 5x7 dp; diff cluster 29 px² at 79,99 5x7 dp |
| d3-row-height | list | rows 56 dp instead of 64 dp | caught | 73.74 | diff cluster 8936 px² at 17,416 43x43 dp; diff cluster 5914 px² at 17,262 43x30 dp; diff cluster 5744 px² at 17,323 43x30 dp |
| d4-fab-margin | list | FAB 24 dp from the edges instead of 16 dp | caught | 97.32 | diff cluster 4149 px² at 347,643 48x53 dp; diff cluster 2458 px² at 332,628 45x40 dp; diff cluster 234 px² at 338,641 12x35 dp |
| d5-menu-order | menu | About above Settings | caught | 99.09 | 2 element(s) more than 2 pt off: "Settings" d=48.3, "About" d=47.699999999999996; diff cluster 22 px² at 275,51 1x8 dp; diff cluster 22 px² at 275,99 1x8 dp |
| d6-hint | add | title hint Name instead of Title | other finding only | 99.16 | 1 RN element(s) missing in the native hierarchy: "Title"; the port has "Name" |
| d7-switch-off | edit | Remind me switch off on a to-do with a reminder | caught | 97.73 | 1 RN element(s) missing in the native hierarchy: "ON"; the port has "OFF"; diff cluster 1367 px² at 285,374 22x13 dp; diff cluster 768 px² at 277,371 14x19 dp |
| d8-wrong-day | date | picker selects the 15th instead of the 14th | caught | 87.6 | 6 RN element(s) missing in the native hierarchy: "THURSDAY", "March 14", "14", "Month grid of days: March 14, 2030" and 2 more; the port has "FRIDAY", "March 15", "15", "Month grid of days: March 15, 2030" and 2 more; diff cluster 4539 px² at 226,445 30x30 dp; diff cluster 4481 px² at 263,445 30x30 dp |
| d9-summary | settings | Night mode summary of the other state | caught | 99.84 | 1 RN element(s) missing in the native hierarchy: "Night mode is off"; the port has "Night mode is on" |
| d10-remove-colour | reminder | Remove button in the accent colour | caught | 38.98 | diff cluster 130033 px² at 0,660 411x47 dp; diff cluster 115 px² at 190,681 5x6 dp; diff cluster 107 px² at 210,681 3x6 dp |

**9 of 10 caught.**

d9 now counts as caught, because the reason names its element. d6 still fails its screen on the planted element: `"Title"` is missing,
and the port has `"Name"`. It is scored "other finding only": d6 was pre-registered with a region and no element pattern, and its
ink (99.16 %) leaves no diff cluster in that region. The rule is not changed after the run.

## Not covered

- scrolling below the first viewport, swipe to delete, drag to reorder, the snackbar
- the time picker, the snooze spinner's open list, notifications and alarms
- rotation, font scale, the application's 11 translations
- an `AlertDialog` (the application has none)
- a physical phone, and any device other than this emulator profile
- the list after an edit is saved (edit-date 04): not judged, because the original itself lands in two states there (amendment 4)
