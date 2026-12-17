# Proof

**Experimental. No ledger run.**

> **The earlier 15 of 16 does not count.** It came from a first version of the port that was a static visual replica: no behaviour,
> geometry tuned to one device, and accessibility frames placed at coordinates read from the original's captures. That is copying the
> answer, not porting. Those runs (50009525925, 50009556985) and their numbers are not evidence. See the pre-registration's
> [amendment 1](../../../examples/minimal-todo-compose/PREREG.md#amendment-1-17-december-2026-before-any-run-of-the-rewritten-port).

The port was rewritten: layout from the original's XML and resource values through Compose layout, the platform rules named in
`mappings/`, and real behaviour (navigation, add, edit, save, date picker, menu, settings) checked with four Maestro flows.
Results of the rewritten port go here once its runs exist, starting with its first complete run as it is.

## Planted defects

Ten defects, pre-registered in [defects.json](../../../examples/minimal-todo-compose/defects.json). On the replica 8 of 10 were caught; that
does not count either. Defect d6 passed there because the replica's accessibility label was separate from the hint it drew (issue #382).
Re-run on the rewritten port: hosted run 50078105796 (light, `defects=true`, 17 December 2026). Scored by `scripts/android-defects.mjs`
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

## Not covered

Scrolling below the first viewport, swipe to delete, drag to reorder, the snackbar, the time picker, the snooze spinner's open list,
notifications and alarms, rotation, font scale, the app's 11 translations, an `AlertDialog` (the application has none), a physical phone,
and any device other than this emulator profile.
