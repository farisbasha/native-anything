# Planted defects: Streakly, React Native to Jetpack Compose (expo-to-compose)

15 defects, written and committed before any run ([defects.json](defects.json), the edits in [defect-patches.json](defect-patches.json)).
Each one is planted alone in the port's source by `build.sh` with `RWA_DEFECT=<id>`, the port is built, and only the screen it touches is proved
against the original of the same run (`scripts/android-defects.sh` or `scripts/ios-defects.sh`, scored by `scripts/android-defects.mjs`). The
rule of the **Result** column was fixed before the run: *caught* = the screen does not pass and a reason names the planted element, or a diff
cluster overlaps the planted region; *other finding only* = the screen does not pass but the reasons do not point at the planted element or region
(ink and missing-element reasons often carry no name); *missed* = the screen still passes. No threshold, region or pattern was changed after a result.
A defect is judged only when the clean port passes the same screen in the same run (**not judged** otherwise).

| Id | Defect | Screen | Result | Screen verdict | Ink % | What the proof reported, or why it missed |
|---|---|---|---|---|---|---|
| c01-today-title-regular | the Today title in regular weight | today | caught | close | 98.2 | ink match 98.2% < 98.5%, mostly in "Today" (72 %) |
| c02-date-not-upper | the date line above the title no longer upper case | today | caught | close | 97.28 | ink match 97.28% < 98.5%, mostly in "THU, 17 DECEMBER" (82 %, the port has "Thu, 17 December" there); 1 RN element(s) missing in the native hierarchy: "THU, 17 DECEMBER"; the port has "Thu, 17 December"; 1 element(s) of the original missing in the port |
| c03-cards-gap-tight | habit cards 8 dp closer together | today | caught | fail | 78.64 | diff cluster 889 px² at 199,616 13x13 dp; diff cluster 724 px² at 101,442 10x20 dp; diff cluster 560 px² at 39,476 13x9 dp |
| c04-plus-button-smaller | the + button 44 dp instead of 48 dp | today | caught | close | 97.14 | ink match 97.14% < 98.5%, mostly in "New habit" (42 %), "⚙︎" (31 %); largest diff cluster 1048 px² > 150 px² at [914,216 76x122] px, mostly in "New habit" (84 %), "+" (16 %); 5 element(s) more than 2 pt off: "THU, 17 DECEMBER" d=4.2000000000000455, "Settings" d=4.2000000000000455, "New habit" d=4.2000000000000455, "Today" d=4.2000000000000455 |
| c05-progress-label-case | Daily progress written Daily Progress | today | caught | close | 98.8 | 1 RN element(s) missing in the native hierarchy: "Daily progress"; the port has "Daily Progress"; 1 element(s) of the original missing in the port |
| c06-today-letter-muted | the letter of today under the week dots in the muted colour | today | missed | pass | 99.32 | Miss reason (judge of this run): a 14 dp glyph in another grey changes well under 1% of the ink, so the ink threshold (98.5%) is not reached, and the element frames carried no text colour (#469). The per-element ink-colour check of #508, merged after this run, catches it when this run's captures are re-judged offline (ink colour 198 levels off, threshold 64); no threshold was loosened (today passed (ink 99.32%)) |
| c07-version-text | version 1.0.1 instead of 1.0.0 | settings | caught | close | 99.06 | 1 RN element(s) missing in the native hierarchy: "1.0.0"; the port has "1.0.1"; 1 element(s) of the original missing in the port |
| c08-appearance-label-missing | the Appearance section label missing | settings | caught | fail | 19.91 | ink match 19.91% < 98.5%, mostly in "System" (22 %), "APPEARANCE" (11 %); 1 RN element(s) missing in the native hierarchy: "APPEARANCE"; 1 element(s) of the original missing in the port |
| c09-reminders-note-text | shorter note under Reminders | settings | caught | close | 97.36 | ink match 97.36% < 98.5%, mostly in "Habits with reminders will notify you" (80 %, the port has "Habits with reminders notify you" there); 1 RN element(s) missing in the native hierarchy: "Habits with reminders will notify you"; the port has "Habits with reminders notify you"; 1 element(s) of the original missing in the port |
| c10-title-left | the page title aligned left instead of centred | settings | caught | fail | 93.57 | ink match 93.57% < 98.5%, mostly in "Settings" (92 %) |
| c12-name-placeholder-text | another placeholder in the name field | new | caught | close | 99.14 | 1 RN element(s) missing in the native hierarchy: "e.g. Drink water"; the port has "e.g. Read", "e.g. Read", "e.g. 8 glasses a day"; 1 element(s) of the original missing in the port |
| c13-field-height | text fields 44 dp high instead of 48 dp | new | other finding only | fail | 56.65 | ink match 56.65% < 98.5%, no labelled element holds 10 % of it; largest diff cluster 7674 px² > 150 px² at [108,2375 425x24] px, mostly in "Every day" (98 %, only in the port) |
| c14-description-label-text | Short description label shortened to Description | edit | caught | close | 98.39 | ink match 98.39% < 98.5%, mostly in "SHORT DESCRIPTION" (96 %, the port has "DESCRIPTION" there); 1 RN element(s) missing in the native hierarchy: "SHORT DESCRIPTION"; the port has "Drink water", "DESCRIPTION", "8 glasses a day"; 1 element(s) of the original missing in the port |
| c15-stat-label-text | the Best tile labelled Longest | habit | caught | close | 99.59 | 1 RN element(s) missing in the native hierarchy: "Best"; the port has "Longest"; 1 element(s) of the original missing in the port |
| c17-edit-chip-stronger | the Edit chip background stronger | habit | caught | close | 99.8 | flat surface in the wrong colour: 8566 px² of background or card fill differ from the original by more than the flat-colour tolerance, mostly in "Edit" (100 %) |

**13 of 15 judged defects caught by the pre-registered rule; the planted screen no longer passes in 14 of 15.** 0 not judged.

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50156945819), android-proof.yml with defects=true on main ec2dd10c (after #497 and #498, before #508): GitHub-hosted ubuntu runner, Android 14 (API 34) google_apis x86_64 emulator, Pixel 6 profile, light mode, first viewport. With #508 (merged after this run) re-judged offline from this run's captures: c06 goes from pass to close and is caught, 14 of 15.

Earlier runs, kept as recorded: [run 50088416231](defects-runs/run-50088416231.md).
