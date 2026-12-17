# Planted defects: Streakly, React Native to SwiftUI (expo-to-swiftui)

16 defects, written and committed before any run ([defects.json](defects.json), the edits in [defect-patches.json](defect-patches.json)).
Each one is planted alone in the port's source by `build.sh` with `RWA_DEFECT=<id>`, the port is built, and only the screen it touches is proved
against the original of the same run (`scripts/android-defects.sh` or `scripts/ios-defects.sh`, scored by `scripts/android-defects.mjs`). The
rule of the **Result** column was fixed before the run: *caught* = the screen does not pass and a reason names the planted element, or a diff
cluster overlaps the planted region; *other finding only* = the screen does not pass but the reasons do not point at the planted element or region
(ink and missing-element reasons often carry no name); *missed* = the screen still passes. No threshold, region or pattern was changed after a result.
A defect is judged only when the clean port passes the same screen in the same run (**not judged** otherwise).

| Id | Defect | Screen | Result | Screen verdict | Ink % | What the proof reported, or why it missed |
|---|---|---|---|---|---|---|
| s01-today-title-regular | the Today title in regular weight | today | other finding only | fail | 94.71 | ink match 94.71% < 98.5%; largest diff cluster 1356 px² > 150 px² at [292,345 48x69] px |
| s02-date-not-upper | the date line above the title no longer upper case | today | caught | close | 97.02 | 1 RN element(s) missing in the native hierarchy: "THU, 17 DECEMBER"; the port has "Thu, 17 December", "+", "⚙︎", "✓" and 31 more; 1 element(s) of the original missing in the port |
| s03-today-letter-muted | the letter of today under the week dots in the muted colour | today | missed | pass | 99.17 | Miss reason: a 14 pt glyph in another grey changes well under 1% of the ink, so the ink threshold (98.5%) is not reached, and the element frames carry no text colour. Reported to the judge owners in #469, no threshold changed (today passed (ink 99.17%)) |
| s04-plus-button-smaller | the + button 44 pt instead of 48 pt | today | caught | fail | 97.45 | 2 element(s) more than 2 pt off: "Settings" d=4, "New habit" d=4; diff cluster 1360 px² at 330,89 31x47 dp; diff cluster 88 px² at 302,107 5x11 dp |
| s05-progress-label-case | Daily progress written Daily Progress | today | caught | close | 99.13 | 1 RN element(s) missing in the native hierarchy: "Daily progress"; the port has "+", "⚙︎", "Daily Progress", "✓" and 31 more; 1 element(s) of the original missing in the port |
| s06-progress-count-swapped | the progress count reads due/done | today | caught | close | 99.12 | 1 RN element(s) missing in the native hierarchy: "1/2"; the port has "+", "⚙︎", "2/1", "✓" and 31 more; 1 element(s) of the original missing in the port |
| s07-settings-button-smaller | the settings button 44 pt instead of 48 pt | today | caught | close | 98.98 | 1 element(s) more than 2 pt off: "Settings" d=4; diff cluster 27 px² at 294,110 1x5 dp; diff cluster 22 px² at 301,109 1x5 dp |
| s08-version-text | version 1.0.1 instead of 1.0.0 | settings | caught | close | 98.11 | 1 RN element(s) missing in the native hierarchy: "1.0.0"; the port has "‹", "System", "Light", "Dark" and 6 more; 1 element(s) of the original missing in the port |
| s09-appearance-label-missing | the Appearance section label missing | settings | caught | fail | 20.12 | 1 RN element(s) missing in the native hierarchy: "APPEARANCE"; the port has "‹", "System", "Light", "Dark" and 5 more; 1 element(s) of the original missing in the port |
| s10-reminders-note-text | shorter note under Reminders | settings | caught | close | 97.29 | 1 RN element(s) missing in the native hierarchy: "Habits with reminders will notify you"; the port has "‹", "System", "Light", "Dark" and 6 more; 1 element(s) of the original missing in the port |
| s11-title-left | the page title aligned left instead of centred | settings | other finding only | fail | 92.69 | ink match 92.69% < 98.5%; largest diff cluster 265 px² > 150 px² at [491,244 25x34] px |
| s12-name-placeholder-text | another placeholder in the name field | new | missed | pass | 99.01 | Miss reason: the screen passes (ink 99.01%, above the 98.5% threshold) and no element finding names the field's hint text. Not investigated further in this lane (whether the iOS hierarchy carries the placeholder); reported in #469 (new passed (ink 99.01%)) |
| s13-field-height | text fields 44 pt high instead of 48 pt | new | other finding only | fail | 53.3 | ink match 53.3% < 98.5%; largest diff cluster 3702 px² > 150 px² at [136,1680 61x86] px |
| s14-description-label-text | Short description label shortened to Description | edit | caught | close | 98.18 | 1 RN element(s) missing in the native hierarchy: "SHORT DESCRIPTION"; the port has "‹", "DESCRIPTION", "💧", "🏃" and 22 more; 1 element(s) of the original missing in the port |
| s15-stat-label-text | the Best tile labelled Longest | habit | caught | close | 99.3 | 1 RN element(s) missing in the native hierarchy: "Best"; the port has "‹", "Edit", "Longest", "‹" and 1 more; 1 element(s) of the original missing in the port |
| s16-edit-chip-stronger | the Edit chip background stronger | habit | other finding only | close | 99.6 | flat surface in the wrong colour: 11918 px² of background or card fill differ from the original by more than the flat-colour tolerance |

**10 of 16 judged defects caught by the pre-registered rule; the planted screen no longer passes in 14 of 16.** 0 not judged.

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50106429548), ios-proof.yml with defects=true: GitHub-hosted macOS runner (macos-26), simulator RWA CI iPhone 16, light mode, first viewport, 3 px per point.
