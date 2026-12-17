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
| f01-today-title-regular | the Today title in regular weight | today | other finding only | close | 98.44 | ink match 98.44% < 98.5% |
| f02-date-not-upper | the date line above the title no longer upper case | today | other finding only | close | 97.56 | ink match 97.56% < 98.5%; 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| f03-cards-gap-tight | habit cards 8 dp closer together | today | caught | fail | 79.2 | diff cluster 816 px² at 199,616 12x13 dp; diff cluster 724 px² at 101,442 10x20 dp; diff cluster 552 px² at 39,476 13x9 dp |
| f04-plus-button-smaller | the + button 44 dp instead of 48 dp | today | caught | close | 97.37 | 5 element(s) more than 2 pt off: "THU, 17 DECEMBER" d=4.2000000000000455, "Settings" d=4.2000000000000455, "New habit" d=4.2000000000000455, "Today" d=4.2000000000000455; diff cluster 1064 px² at 348,82 30x46 dp; diff cluster 138 px² at 306,99 5x14 dp |
| f05-progress-label-case | Daily progress written Daily Progress | today | other finding only | close | 99.06 | 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| f06-today-letter-muted | the letter of today under the week dots in the muted colour | today | missed | pass | 99.61 | Miss reason: a 14 dp glyph in another grey changes well under 1% of the ink, so the ink threshold (98.5%) is not reached, and the element frames carry no text colour. Reported to the judge owners in #469, no threshold changed (today passed (ink 99.61%)) |
| f07-version-text | version 1.0.1 instead of 1.0.0 | settings | other finding only | close | 99.26 | 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| f08-appearance-label-missing | the Appearance section label missing | settings | other finding only | fail | 18 | ink match 18% < 98.5%; largest diff cluster 29676 px² > 150 px² at [102,456 874x86] px; 1 element(s) of the original missing in the port |
| f09-reminders-note-text | shorter note under Reminders | settings | other finding only | close | 97.49 | ink match 97.49% < 98.5%; 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| f10-title-left | the page title aligned left instead of centred | settings | other finding only | fail | 93.66 | ink match 93.66% < 98.5%; largest diff cluster 167 px² > 150 px² at [312,196 18x30] px |
| f12-name-placeholder-text | another placeholder in the name field | new | other finding only | close | 98.81 | 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| f13-field-height | text fields 44 dp high instead of 48 dp | new | other finding only | fail | 56.45 | ink match 56.45% < 98.5%; largest diff cluster 7667 px² > 150 px² at [109,2375 425x24] px |
| f14-description-label-text | Short description label shortened to Description | edit | other finding only | close | 98.11 | ink match 98.11% < 98.5%; 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| f15-stat-label-text | the Best tile labelled Longest | habit | other finding only | close | 99.75 | 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| f17-edit-chip-stronger | the Edit chip background stronger | habit | other finding only | close | 99.95 | flat surface in the wrong colour: 8561 px² of background or card fill differ from the original by more than the flat-colour tolerance |

**2 of 15 judged defects caught by the pre-registered rule; the planted screen no longer passes in 14 of 15.** 0 not judged.

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50095966286), android-proof.yml with defects=true: GitHub-hosted ubuntu runner, Android 14 (API 34) google_apis x86_64 emulator, Pixel 6 profile, light mode, first viewport, Flutter 3.50.3.
