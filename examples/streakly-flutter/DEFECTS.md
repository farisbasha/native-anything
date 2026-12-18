# Planted defects: Streakly, React Native to Flutter (expo-to-flutter)

15 defects, written and committed before any run ([defects.json](defects.json), the edits in [defect-patches.json](defect-patches.json)).
Each one is planted alone in the port's source by `build.sh` with `RWA_DEFECT=<id>`, the port is built, and only the screen it touches is proved
against the original of the same run (`scripts/android-defects.sh` or `scripts/ios-defects.sh`, scored by `scripts/android-defects.mjs`). The
rule of the **Result** column was fixed before the run: *caught* = the screen does not pass and a reason names the planted element, or a diff
cluster overlaps the planted region; *other finding only* = the screen does not pass but the reasons do not point at the planted element or region
(ink and missing-element reasons often carry no name); *missed* = the screen still passes. No threshold, region or pattern was changed after a result.
A defect is judged only when the clean port passes the same screen in the same run (**not judged** otherwise).

| Id | Defect | Screen | Result | Screen verdict | Ink % | What the proof reported, or why it missed |
|---|---|---|---|---|---|---|
| f01-today-title-regular | the Today title in regular weight | today | missed | pass | 98.55 | Miss reason: the regular-weight title changes the ink by about 1.5 %, right at the ink threshold (98.5 %): this run measured 98.55 % (pass), the 17 Dec run 98.44 % (close). No element finding covers a weight change; no threshold changed (today passed (ink 98.55%)) |
| f02-date-not-upper | the date line above the title no longer upper case | today | caught | close | 97.91 | ink match 97.91% < 98.5%, mostly in "FRI, 18 DECEMBER" (97 %, the port has "Fri, 18 December" there); 1 RN element(s) missing in the native hierarchy: "FRI, 18 DECEMBER"; the port has "Fri, 18 December"; 1 element(s) of the original missing in the port |
| f03-cards-gap-tight | habit cards 8 dp closer together | today | caught | fail | 75.95 | diff cluster 861 px² at 146,616 13x13 dp; diff cluster 861 px² at 253,616 13x13 dp; diff cluster 724 px² at 101,442 10x20 dp |
| f04-plus-button-smaller | the + button 44 dp instead of 48 dp | today | caught | close | 97.43 | ink match 97.43% < 98.5%, mostly in "New habit" (50 %), "⚙︎" (36 %); largest diff cluster 1064 px² > 150 px² at [914,216 79x122] px, mostly in "New habit" (84 %), "+" (16 %); 5 element(s) more than 2 pt off: "FRI, 18 DECEMBER" d=4.2000000000000455, "Settings" d=4.2000000000000455, "New habit" d=4.2000000000000455, "Today" d=4.2000000000000455 |
| f05-progress-label-case | Daily progress written Daily Progress | today | caught | close | 99.19 | 1 RN element(s) missing in the native hierarchy: "Daily progress"; the port has "Daily Progress"; 1 element(s) of the original missing in the port |
| f06-today-letter-muted | the letter of today under the week dots in the muted colour | today | caught | close | 99.75 | diff cluster 18 px² at 364,357 1x6 dp; diff cluster 18 px² at 364,505 1x6 dp |
| f07-version-text | version 1.0.1 instead of 1.0.0 | settings | caught | close | 99.26 | 1 RN element(s) missing in the native hierarchy: "1.0.0"; the port has "1.0.1"; 1 element(s) of the original missing in the port |
| f08-appearance-label-missing | the Appearance section label missing | settings | caught | fail | 18 | ink match 18% < 98.5%, mostly in "System" (21 %), "APPEARANCE" (11 %); 1 RN element(s) missing in the native hierarchy: "APPEARANCE"; 1 element(s) of the original missing in the port |
| f09-reminders-note-text | shorter note under Reminders | settings | caught | close | 97.49 | ink match 97.49% < 98.5%, mostly in "Habits with reminders will notify you" (87 %, the port has "Habits with reminders notify you" there); 1 RN element(s) missing in the native hierarchy: "Habits with reminders will notify you"; the port has "Habits with reminders notify you"; 1 element(s) of the original missing in the port |
| f10-title-left | the page title aligned left instead of centred | settings | caught | fail | 93.66 | ink match 93.66% < 98.5%, mostly in "Settings" (95 %); largest diff cluster 167 px² > 150 px² at [312,196 18x30] px, mostly in "Settings" (100 %); ink colour differs in 1 element(s) by more than 64 levels: "Settings" #000000 in the original, not found in the port (background there: moved, changed or gone) |
| f12-name-placeholder-text | another placeholder in the name field | new | caught | close | 98.81 | 1 RN element(s) missing in the native hierarchy: "e.g. Drink water"; the port has "e.g. Read"; 1 element(s) of the original missing in the port |
| f13-field-height | text fields 44 dp high instead of 48 dp | new | other finding only | fail | 56.45 | ink match 56.45% < 98.5%, no labelled element holds 10 % of it; largest diff cluster 7667 px² > 150 px² at [109,2375 425x24] px, mostly in "Every day" (98 %, only in the port) |
| f14-description-label-text | Short description label shortened to Description | edit | caught | close | 98.11 | ink match 98.11% < 98.5%, mostly in "SHORT DESCRIPTION" (83 %, the port has "DESCRIPTION" there), "8 glasses a day" (10 %); 1 RN element(s) missing in the native hierarchy: "SHORT DESCRIPTION"; the port has "DESCRIPTION"; ink colour differs in 1 element(s) by more than 64 levels: "SHORT DESCRIPTION" #60646C in the original, not found in the port (background there: moved, changed or gone); 1 element(s) of the original missing in the port |
| f15-stat-label-text | the Best tile labelled Longest | habit | caught | close | 99.75 | 1 RN element(s) missing in the native hierarchy: "Best"; the port has "Longest"; 1 element(s) of the original missing in the port |
| f17-edit-chip-stronger | the Edit chip background stronger | habit | caught | close | 99.96 | flat surface in the wrong colour: 8561 px² of background or card fill differ from the original by more than the flat-colour tolerance, mostly in "Edit" (100 %) |

**13 of 15 judged defects caught by the pre-registered rule; the planted screen no longer passes in 14 of 15.** 0 not judged.

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50190069332), android-proof.yml with defects=true on main 87c07445 (after #497, #498, #508, #511, #522), attempt 2 (attempt 1 failed on a corrupt NDK download on the runner): GitHub-hosted ubuntu runner, Android 14 (API 34) google_apis x86_64 emulator, Pixel 6 profile, light mode, first viewport, Flutter 3.50.3.

Earlier runs, kept as recorded: [run 50095966286](defects-runs/run-50095966286.md).
