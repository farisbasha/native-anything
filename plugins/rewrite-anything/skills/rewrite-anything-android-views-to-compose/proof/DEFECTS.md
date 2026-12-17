# Planted defects: android-views-to-compose

Ten defects, fixed before any defect was run ([defects.json](../../../examples/minimal-todo-compose/defects.json), public pre-registration).
Each one is built into the port alone, and only the screen it touches is proved. Scored by `scripts/android-defects.mjs`:
a catch needs the screen to fail **and** a reason naming the element or a diff cluster in the listed region.

Run: iteration 13 light, hosted run 50120196169 (17 December 2026), on the final port, judged with the element names of #455.
An earlier run on an older port (50078105796: 8 of 10) is kept as recorded in [README.md](README.md).

| Defect | Screen | What | Result | Why missed | Evidence |
|---|---|---|---|---|---|
| d1-circle-colour | list | first letter circle in another Material colour | caught | | ink 97.23; diff cluster 8956 px² at 17,90 43x43 dp; diff cluster 152 px² at 36,113 5x5 dp; diff cluster 117 px² at 36,106 5x4 dp |
| d2-no-time | list | first reminder time not shown | caught | | ink 98.22; 1 RN element(s) missing in the native hierarchy: "Mar 14, 2030  6:30 PM"; diff cluster 37 px² at 79,110 5x7 dp; diff cluster 29 px² at 79,99 5x7 dp |
| d3-row-height | list | rows 56 dp instead of 64 dp | caught | | ink 73.74; diff cluster 8936 px² at 17,416 43x43 dp; diff cluster 5914 px² at 17,262 43x30 dp; diff cluster 5744 px² at 17,323 43x30 dp |
| d4-fab-margin | list | FAB 24 dp from the edges instead of 16 dp | caught | | ink 97.32; diff cluster 4149 px² at 347,643 48x53 dp; diff cluster 2458 px² at 332,628 45x40 dp; diff cluster 234 px² at 338,641 12x35 dp |
| d5-menu-order | menu | About above Settings | caught | | ink 99.09; 2 element(s) more than 2 pt off: "Settings" d=48.3, "About" d=47.699999999999996; diff cluster 22 px² at 275,51 1x8 dp; diff cluster 22 px² at 275,99 1x8 dp |
| d6-hint | add | title hint Name instead of Title | missed | Not caught under the pre-registered rule: the screen fails on the planted element (`"Title"` missing, the port has `"Name"`), but d6 was registered with a region and no element pattern, and at ink 99.16 no diff cluster lies in that region. The rule is not changed after the run. | ink 99.16; 1 RN element(s) missing in the native hierarchy: "Title"; the port has "Name" |
| d7-switch-off | edit | Remind me switch off on a to-do with a reminder | caught | | ink 97.73; 1 RN element(s) missing in the native hierarchy: "ON"; the port has "OFF"; diff cluster 1367 px² at 285,374 22x13 dp; diff cluster 768 px² at 277,371 14x19 dp |
| d8-wrong-day | date | picker selects the 15th instead of the 14th | caught | | ink 87.6; 6 RN element(s) missing in the native hierarchy: "THURSDAY", "March 14", "14", "Month grid of days: March 14, 2030" and 2 more; the port has "FRIDAY", "March 15", "15", "Month grid of days: March 15, 2030" and 2 more; diff cluster 4539 px² at 226,445 30x30 dp; diff cluster 4481 px² at 263,445 30x30 dp |
| d9-summary | settings | Night mode summary of the other state | caught | | ink 99.84; 1 RN element(s) missing in the native hierarchy: "Night mode is off"; the port has "Night mode is on" |
| d10-remove-colour | reminder | Remove button in the accent colour | caught | | ink 38.98; diff cluster 130033 px² at 0,660 411x47 dp; diff cluster 115 px² at 190,681 5x6 dp; diff cluster 107 px² at 210,681 3x6 dp |

**9 of 10 caught.**
