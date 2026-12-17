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
| c01-today-title-regular | the Today title in regular weight | today | other finding only | close | 98.2 | ink match 98.2% < 98.5% |
| c02-date-not-upper | the date line above the title no longer upper case | today | other finding only | close | 97.28 | ink match 97.28% < 98.5%; 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| c03-cards-gap-tight | habit cards 8 dp closer together | today | caught | fail | 78.64 | diff cluster 889 px² at 199,616 13x13 dp; diff cluster 724 px² at 101,442 10x20 dp; diff cluster 560 px² at 39,476 13x9 dp |
| c04-plus-button-smaller | the + button 44 dp instead of 48 dp | today | caught | close | 97.14 | 5 element(s) more than 2 pt off: "THU, 17 DECEMBER" d=4.2000000000000455, "Settings" d=4.2000000000000455, "New habit" d=4.2000000000000455, "Today" d=4.2000000000000455; diff cluster 1048 px² at 348,82 29x46 dp; diff cluster 138 px² at 306,99 5x14 dp |
| c05-progress-label-case | Daily progress written Daily Progress | today | other finding only | close | 98.8 | 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| c06-today-letter-muted | the letter of today under the week dots in the muted colour | today | missed | pass | 99.32 | Miss reason: a 14 dp glyph in another grey changes well under 1% of the ink, so the ink threshold (98.5%) is not reached, and the element frames carry no text colour. Reported to the judge owners in #469, no threshold changed (today passed (ink 99.32%)) |
| c07-version-text | version 1.0.1 instead of 1.0.0 | settings | other finding only | close | 99.06 | 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| c08-appearance-label-missing | the Appearance section label missing | settings | other finding only | fail | 19.91 | ink match 19.91% < 98.5%; largest diff cluster 29545 px² > 150 px² at [102,456 873x86] px; 1 element(s) of the original missing in the port |
| c09-reminders-note-text | shorter note under Reminders | settings | other finding only | close | 97.36 | ink match 97.36% < 98.5%; 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| c10-title-left | the page title aligned left instead of centred | settings | other finding only | fail | 93.57 | ink match 93.57% < 98.5% |
| c12-name-placeholder-text | another placeholder in the name field | new | other finding only | close | 99.14 | 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| c13-field-height | text fields 44 dp high instead of 48 dp | new | other finding only | fail | 56.65 | ink match 56.65% < 98.5%; largest diff cluster 7674 px² > 150 px² at [108,2375 425x24] px |
| c14-description-label-text | Short description label shortened to Description | edit | other finding only | close | 98.39 | ink match 98.39% < 98.5%; 1 RN element(s) missing in the native hierarchy; 1 element(s) of the original missing in the port |
| c15-stat-label-text | the Best tile labelled Longest | habit | not judged | fail | 12.53 | the clean port does not pass habit in this run (ink 12.53%), so a failure cannot be put on the defect. ink match 12.53% < 98.5%; largest diff cluster 677775 px² > 150 px² at [1,127 1078x2012] px; 4 element(s) of the original missing in the port |
| c17-edit-chip-stronger | the Edit chip background stronger | habit | not judged | fail | 12.79 | the clean port does not pass habit in this run (ink 12.53%), so a failure cannot be put on the defect. diff cluster 677605 px² at 0,48 411x766 dp; diff cluster 1921 px² at 284,70 53x24 dp; 4 element(s) of the original missing in the port |

**2 of 13 judged defects caught by the pre-registered rule; the planted screen no longer passes in 12 of 13.** 2 not judged.

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50088416231), android-proof.yml with defects=true: GitHub-hosted ubuntu runner, Android 14 (API 34) google_apis x86_64 emulator, Pixel 6 profile, light mode, first viewport. The clean port failed the habit screen in this run (issue #462), so the two habit defects are not judged.
