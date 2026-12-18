# Ink colour per element: the colour check of the app judge

Question (#469): why does a small text in another colour pass? On the Streakly ports, the letter of today under the week
dots painted in the muted grey instead of the text colour (planted defects `c06`, `f06`, `s03`) passed with ink 99.32 %
(Compose), 99.61 % (Flutter) and 99.17 % (SwiftUI).

## Why it passed

Measured on the Compose capture of run 50088416231 (the same holds for Flutter): the planted change touches 444 pixels
(three 14 dp letters, one per habit card). pixelmatch counts 246 of them, 130 more are marked anti-aliasing and not
counted, and 54 survive the 3x3 erosion that builds diff clusters, so the largest cluster is 18 px² (the cluster limit is
150 px²). 246 counted pixels out of 137,793 ink pixels on the screen is 0.18 %: the ink threshold (98.5 %) allows up to
about 2,000. Each check works as designed; a glyph that small cannot move a whole-screen score, and its strokes (3 to 4 px
wide) are too thin to leave a solid cluster. No threshold was changed to catch it.

## The check

For each labelled leaf element of the original (an element with no other element inside it, so a letter and never the
card around it), `src/modes/app/comparators/colour.ts`:

1. takes the background as the most common colour on the element box's edge;
2. takes the solid ink of the original: pixels more than 24 levels from the background whose 8 neighbours are within 16
   levels of them (stroke cores, never anti-aliased edges);
3. for each such pixel, takes the closest colour among the port's pixels within 1 px, with the whole element moved by the
   offset (up to the frame tolerance, `framePt`, 2 pt) that matches best, as the frame check allows the same offset;
4. the element's difference is the median of those distances (largest channel).

The screen does not pass when any element's difference is above `textColourDelta` (default **64**); the reason names the
element and both colours (`ink colour differs in 1 element(s) by more than 64 levels: "T" #000000 in the original,
#B9BBC6 in the port`). The check only adds a way to fail; it never makes a failing screen pass, and it needs the
original's element list. `textColourDelta` is a threshold where lower is stricter (`rwa` judge-change direction: down).

**In-sample.** The core rule, the 64 default and the offset search were settled while looking at the `c06` / `f06`
captures and at the clean pairs below (a first version that took the median colour of the farthest 20 % of box pixels
read 192 on a clean multi-colour calendar cell and 233 on a clean back button 5 px off; this version reads 0 on both).
So the two catches below are not held-out evidence. The independent evidence is the judge self-test (see the pull
request) and the next planted-defect runs, which were not looked at.

## Noise floor and catches

Generated, not typed: `node scripts/trust/text-colour-noise.mjs` with the artifacts of the three defect runs of 17 Dec
(android-proof 50088416231 and 50095966286, ios-proof 50106429548) and of the runs behind the committed capture sets
(`docs/trust/capture-sets.json`: android-proof 49827054399, 49854046830, 50029703965, 49910156763, 50006938500 with the
recorded geometry, ios-proof 49987302292), plus A/A between the originals of 50095966286 and 50088416231. The committed
rows need no artifact. "Largest difference" is the worst element of the pair. Older artifacts kept no element list; their
elements are the `rn=[...]` boxes of the run's `frames.txt`.

| Pair | Kind | Leaf elements | Largest difference | Element, original / port | Recorded verdict |
|---|---|---:|---:|---|---|
| driftnote-swiftui editor (committed) | clean | 0 | 0 | - |  |
| driftnote-swiftui history (committed) | clean | 22 | 0 | ", Editor" #0F172A / #0F172A |  |
| driftnote-swiftui search (committed) | clean | 19 | 0 | "Search" #0F172A / #0F172A |  |
| driftnote-swiftui settings (committed) | clean | 30 | 0 | "Settings" #0F172A / #0F172A |  |
| driftnote-swiftui sync (committed) | clean | 16 | 0 | "Sync Status" #0F172A / #0F172A |  |
| driftnote-swiftui trash (committed) | clean | 12 | 0 | ", Back" #0F172A / #0F172A |  |
| streakly-swiftui edit (committed) | clean | 41 | 1 | "💧" #22B0FD / #22B1FE |  |
| streakly-swiftui habit (committed) | clean | 41 | 35 | "Next month" #A8A8AA / #CBCBCD |  |
| streakly-swiftui new (committed) | clean | 39 | 1 | "💧" #23B2FE / #23B2FF |  |
| streakly-swiftui settings (committed) | clean | 14 | 0 | "Back" #000000 / #000000 |  |
| streakly-swiftui today (committed) | clean | 9 | 0 | "SUN, 13 DECEMBER" #60646C / #60646C |  |
| r50088416231 edit | clean | 43 | 0 | "‹" #000000 / #000000 | pass |
| r50088416231 habit | clean | 4 | 98 | "Thu, Dec 17" #9DB2DC / #FFFFFF | fail |
| r50088416231 new | clean | 43 | 0 | "‹" #000000 / #000000 | pass |
| r50088416231 settings | clean | 15 | 0 | "‹" #000000 / #000000 | pass |
| r50088416231 today | clean | 37 | 10 | "🏃" #A6AA7E / #B0B083 | pass |
| r50088416231 c01-today-title-regular | planted | 37 | 10 | "🏃" #A6AA7E / #B0B083 | close |
| r50088416231 c02-date-not-upper | planted | 37 | 10 | "🏃" #A6AA7E / #B0B083 | close |
| r50088416231 c03-cards-gap-tight | planted | 37 | 243 | "Read 20 pages" #000000 / #F0F0F3 | fail |
| r50088416231 c04-plus-button-smaller | planted | 37 | 10 | "🏃" #A6AA7E / #B0B083 | close |
| r50088416231 c05-progress-label-case | planted | 37 | 10 | "🏃" #A6AA7E / #B0B083 | close |
| r50088416231 c06-today-letter-muted | planted | 37 | 198 | "T" #000000 / #B9BBC6 | pass |
| r50088416231 c07-version-text | planted | 15 | 0 | "‹" #000000 / #000000 | close |
| r50088416231 c08-appearance-label-missing | planted | 15 | 243 | "Light" #000000 / #F0F0F3 | fail |
| r50088416231 c09-reminders-note-text | planted | 15 | 0 | "‹" #000000 / #000000 | close |
| r50088416231 c10-title-left | planted | 15 | 255 | "Settings" #000000 / #FFFFFF | fail |
| r50088416231 c12-name-placeholder-text | planted | 43 | 2 | "e.g. Drink water" #B9BBC6 / #BBBCC7 | close |
| r50088416231 c13-field-height | planted | 43 | 178 | "🙏" #FFCA28 / #E0CAC8 | fail |
| r50088416231 c14-description-label-text | planted | 43 | 144 | "SHORT DESCRIPTION" #60646C / #F0F0F3 | close |
| r50088416231 c15-stat-label-text | planted | 4 | 98 | "Thu, Dec 17" #9DB2DC / #FFFFFF | fail |
| r50088416231 c17-edit-chip-stronger | planted | 4 | 98 | "Thu, Dec 17" #9DB2DC / #FFFFFF | fail |
| r50095966286 edit | clean | 43 | 0 | "‹" #000000 / #000000 | pass |
| r50095966286 habit | clean | 58 | 3 | "›" #A5A5A8 / #A8A8AA | pass |
| r50095966286 new | clean | 43 | 0 | "‹" #000000 / #000000 | pass |
| r50095966286 settings | clean | 15 | 0 | "‹" #000000 / #000000 | pass |
| r50095966286 today | clean | 37 | 10 | "🏃" #A6AA7E / #B0B083 | pass |
| r50095966286 f01-today-title-regular | planted | 37 | 10 | "🏃" #A6AA7E / #B0B083 | close |
| r50095966286 f02-date-not-upper | planted | 37 | 10 | "🏃" #A6AA7E / #B0B083 | close |
| r50095966286 f03-cards-gap-tight | planted | 37 | 243 | "Read 20 pages" #000000 / #F0F0F3 | fail |
| r50095966286 f04-plus-button-smaller | planted | 37 | 10 | "🏃" #A6AA7E / #B0B083 | close |
| r50095966286 f05-progress-label-case | planted | 37 | 10 | "🏃" #A6AA7E / #B0B083 | close |
| r50095966286 f06-today-letter-muted | planted | 37 | 198 | "T" #000000 / #B9BBC6 | pass |
| r50095966286 f07-version-text | planted | 15 | 0 | "‹" #000000 / #000000 | close |
| r50095966286 f08-appearance-label-missing | planted | 15 | 243 | "Light" #000000 / #F0F0F3 | fail |
| r50095966286 f09-reminders-note-text | planted | 15 | 0 | "‹" #000000 / #000000 | close |
| r50095966286 f10-title-left | planted | 15 | 255 | "Settings" #000000 / #FFFFFF | fail |
| r50095966286 f12-name-placeholder-text | planted | 43 | 0 | "‹" #000000 / #000000 | close |
| r50095966286 f13-field-height | planted | 43 | 178 | "🙏" #FFCA28 / #E0CAC8 | fail |
| r50095966286 f14-description-label-text | planted | 43 | 144 | "SHORT DESCRIPTION" #60646C / #F0F0F3 | close |
| r50095966286 f15-stat-label-text | planted | 58 | 3 | "›" #A5A5A8 / #A8A8AA | close |
| r50095966286 f17-edit-chip-stronger | planted | 58 | 3 | "›" #A5A5A8 / #A8A8AA | close |
| r50106429548 edit | clean | 41 | 1 | "💧" #C3DBF4 / #C4DBF4 | pass |
| r50106429548 habit | clean | 41 | 35 | "Next month" #A8A8AA / #CBCBCD | pass |
| r50106429548 new | clean | 39 | 0 | "Back" #000000 / #000000 | pass |
| r50106429548 settings | clean | 14 | 0 | "Back" #000000 / #000000 | pass |
| r50106429548 today | clean | 9 | 0 | "THU, 17 DECEMBER" #60646C / #60646C | pass |
| r50106429548 s01-today-title-regular | planted | 9 | 238 | "Today" #000000 / #EEEEEE | fail |
| r50106429548 s02-date-not-upper | planted | 9 | 104 | "THU, 17 DECEMBER" #60646C / #C8CACC | close |
| r50106429548 s03-today-letter-muted | planted | 9 | 0 | "THU, 17 DECEMBER" #60646C / #60646C | pass |
| r50106429548 s04-plus-button-smaller | planted | 9 | 51 | "Settings" #000000 / #323233 | fail |
| r50106429548 s05-progress-label-case | planted | 9 | 0 | "THU, 17 DECEMBER" #60646C / #60646C | close |
| r50106429548 s06-progress-count-swapped | planted | 9 | 0 | "THU, 17 DECEMBER" #60646C / #60646C | close |
| r50106429548 s07-settings-button-smaller | planted | 9 | 0 | "THU, 17 DECEMBER" #60646C / #60646C | close |
| r50106429548 s08-version-text | planted | 14 | 0 | "Back" #000000 / #000000 | close |
| r50106429548 s09-appearance-label-missing | planted | 14 | 243 | "Light" #000000 / #F0F0F3 | fail |
| r50106429548 s10-reminders-note-text | planted | 14 | 0 | "Back" #000000 / #000000 | close |
| r50106429548 s11-title-left | planted | 14 | 255 | "Settings" #000000 / #FFFFFF | fail |
| r50106429548 s12-name-placeholder-text | planted | 39 | 0 | "Back" #000000 / #000000 | pass |
| r50106429548 s13-field-height | planted | 39 | 205 | "🌱" #6AB318 / #E0E1E6 | fail |
| r50106429548 s14-description-label-text | planted | 41 | 144 | "SHORT DESCRIPTION" #60646C / #F0F0F3 | close |
| r50106429548 s15-stat-label-text | planted | 41 | 35 | "Next month" #A8A8AA / #CBCBCD | close |
| r50106429548 s16-edit-chip-stronger | planted | 41 | 35 | "Next month" #A8A8AA / #CBCBCD | close |
| original edit | A/A | 43 | 0 | "‹" #000000 / #000000 |  |
| original habit | A/A | 58 | 240 | "7" #FFFFFF / #0F0F19 |  |
| original new | A/A | 43 | 0 | "‹" #000000 / #000000 |  |
| original settings | A/A | 15 | 0 | "‹" #000000 / #000000 |  |
| original today | A/A | 37 | 0 | "THU, 17 DECEMBER" #60646C / #60646C |  |
| cs-49827054399 edit | clean | 43 | 0 | "‹" #000000 / #000000 | pass |
| cs-49827054399 habit | clean | 58 | 3 | "›" #A5A5A8 / #A8A8AB | pass |
| cs-49827054399 new | clean | 43 | 0 | "‹" #000000 / #000000 | pass |
| cs-49827054399 settings | clean | 15 | 0 | "‹" #000000 / #000000 | pass |
| cs-49827054399 today | clean | 37 | 0 | "WED, 16 DECEMBER" #60646C / #60646C | pass |
| cs-49854046830 edit | clean | 43 | 0 | "‹" #000000 / #000000 | pass |
| cs-49854046830 habit | clean | 58 | 3 | "›" #A5A5A8 / #A8A8AA | pass |
| cs-49854046830 new | clean | 43 | 0 | "‹" #000000 / #000000 | pass |
| cs-49854046830 settings | clean | 15 | 0 | "‹" #000000 / #000000 | close |
| cs-49854046830 today | clean | 37 | 0 | "WED, 16 DECEMBER" #60646C / #60646C | pass |
| cs-50029703965 edit | clean | 43 | 0 | "‹" #000000 / #000000 | pass |
| cs-50029703965 habit | clean | 58 | 3 | "›" #A5A5A8 / #A8A8AA | pass |
| cs-50029703965 new | clean | 43 | 0 | "‹" #000000 / #000000 | pass |
| cs-50029703965 settings | clean | 15 | 0 | "‹" #000000 / #000000 | pass |
| cs-50029703965 today | clean | 37 | 10 | "🏃" #A6AA7E / #B0B083 | pass |
| cs-49910156763 editor | clean | 17 | 0 | "" #0F172A / #0F172A | pass |
| cs-49910156763 history | clean | 26 | 0 | "" #0F172A / #0F172A | pass |
| cs-49910156763 notes | clean | 27 | 0 | "Driftnote" #0F172A / #0F172A | pass |
| cs-49910156763 search | clean | 20 | 0 | "Search" #0F172A / #0F172A | pass |
| cs-49910156763 settings | clean | 23 | 0 | "Settings" #0F172A / #0F172A | pass |
| cs-49910156763 sync | clean | 15 | 0 | "Sync Status" #0F172A / #0F172A | pass |
| cs-49910156763 trash | clean | 16 | 0 | "" #0F172A / #0F172A | pass |
| cs-50006938500 habit | clean | 8 | 1 | "Drink water
Goal: every " #E0E5F4 / #DFE5F5 | pass |
| cs-50006938500 new | clean | 23 | 0 | "Dismiss" #504539 / #504539 | pass |
| cs-50006938500 stats | clean | 6 | 1 | "Habits done, last 7 days" #D3BA9B / #D3BB9C | pass |
| cs-50006938500 today | clean | 17 | 1 | "Drink water
3 days strea" #E0DFE8 / #DFDFE8 | pass |
| cs-49987302292 edit | clean | 41 | 0 | "Back" #1A1B1E / #1A1B1E | pass |
| cs-49987302292 habit | clean | 41 | 32 | "Next month" #5F6062 / #3F4042 | pass |
| cs-49987302292 new | clean | 39 | 0 | "Back" #1A1B1E / #1A1B1E | pass |
| cs-49987302292 settings | clean | 14 | 0 | "Back" #1A1B1E / #1A1B1E | pass |
| cs-49987302292 today | clean | 9 | 0 | "THU, 17 DECEMBER" #B0B4BA / #B0B4BA | pass |

## A/A on iOS, light and dark (added after the merge)

Generated with `node scripts/trust/text-colour-noise.mjs --noise <artifact> --scale 3 --top 62 --bottom 34 --artifact <artifact> ...`
from two ios-proof runs on main with `noise_floor=true`, 3 captures of the original per screen: light run 50177962360
(`rewrite-anything.config.json`) and dark run 50181757240 (`rewrite-anything.dark.config.json`). A/A rows compare two
captures of the same original in one run (3 pairs per screen); the `clean` rows are the clean port of the same run.

| Pair | Kind | Leaf elements | Largest difference | Element, original / port | Recorded verdict |
|---|---|---:|---:|---|---|
| aa-light light edit 01/02 | A/A | 41 | 0 | "Back" #000000 / #000000 |  |
| aa-light light edit 01/03 | A/A | 41 | 0 | "Back" #000000 / #000000 |  |
| aa-light light edit 02/03 | A/A | 41 | 0 | "Back" #000000 / #000000 |  |
| aa-light light habit 01/02 | A/A | 41 | 0 | "Back" #000000 / #000000 |  |
| aa-light light habit 01/03 | A/A | 41 | 0 | "Back" #000000 / #000000 |  |
| aa-light light habit 02/03 | A/A | 41 | 0 | "Back" #000000 / #000000 |  |
| aa-light light new 01/02 | A/A | 41 | 0 | "Back" #000000 / #000000 |  |
| aa-light light new 01/03 | A/A | 41 | 0 | "Back" #000000 / #000000 |  |
| aa-light light new 02/03 | A/A | 41 | 0 | "Back" #000000 / #000000 |  |
| aa-light light settings 01/02 | A/A | 14 | 0 | "Back" #000000 / #000000 |  |
| aa-light light settings 01/03 | A/A | 14 | 0 | "Back" #000000 / #000000 |  |
| aa-light light settings 02/03 | A/A | 14 | 0 | "Back" #000000 / #000000 |  |
| aa-light light today 01/02 | A/A | 9 | 0 | "THU, 17 DECEMBER" #60646C / #60646C |  |
| aa-light light today 01/03 | A/A | 9 | 0 | "THU, 17 DECEMBER" #60646C / #60646C |  |
| aa-light light today 02/03 | A/A | 9 | 0 | "THU, 17 DECEMBER" #60646C / #60646C |  |
| aa-dark dark edit 01/02 | A/A | 41 | 0 | "Back" #1A1B1E / #1A1B1E |  |
| aa-dark dark edit 01/03 | A/A | 41 | 0 | "Back" #1A1B1E / #1A1B1E |  |
| aa-dark dark edit 02/03 | A/A | 41 | 0 | "Back" #1A1B1E / #1A1B1E |  |
| aa-dark dark habit 01/02 | A/A | 41 | 0 | "Back" #1A1B1E / #1A1B1E |  |
| aa-dark dark habit 01/03 | A/A | 41 | 0 | "Back" #1A1B1E / #1A1B1E |  |
| aa-dark dark habit 02/03 | A/A | 41 | 0 | "Back" #1A1B1E / #1A1B1E |  |
| aa-dark dark new 01/02 | A/A | 41 | 0 | "Back" #1A1B1E / #1A1B1E |  |
| aa-dark dark new 01/03 | A/A | 41 | 0 | "Back" #1A1B1E / #1A1B1E |  |
| aa-dark dark new 02/03 | A/A | 41 | 0 | "Back" #1A1B1E / #1A1B1E |  |
| aa-dark dark settings 01/02 | A/A | 14 | 0 | "Back" #1A1B1E / #1A1B1E |  |
| aa-dark dark settings 01/03 | A/A | 14 | 0 | "Back" #1A1B1E / #1A1B1E |  |
| aa-dark dark settings 02/03 | A/A | 14 | 0 | "Back" #1A1B1E / #1A1B1E |  |
| aa-dark dark today 01/02 | A/A | 9 | 0 | "THU, 17 DECEMBER" #B0B4BA / #B0B4BA |  |
| aa-dark dark today 01/03 | A/A | 9 | 18 | "🏃, Morning run, Rest da" #111C19 / #1D2E29 |  |
| aa-dark dark today 02/03 | A/A | 9 | 18 | "🏃, Morning run, Rest da" #111C19 / #1D2E29 |  |
| aa-light edit | clean | 41 | 1 | "💧" #C3DBF4 / #C4DBF4 | pass |
| aa-light habit | clean | 41 | 35 | "Next month" #A8A8AA / #CBCBCD | pass |
| aa-light new | clean | 41 | 0 | "Back" #000000 / #000000 | pass |
| aa-light settings | clean | 14 | 0 | "Back" #000000 / #000000 | pass |
| aa-light today | clean | 9 | 0 | "THU, 17 DECEMBER" #60646C / #60646C | pass |
| aa-dark edit | clean | 41 | 0 | "Back" #1A1B1E / #1A1B1E | pass |
| aa-dark habit | clean | 41 | 32 | "Next month" #5F6062 / #3F4042 | pass |
| aa-dark new | clean | 41 | 0 | "Back" #1A1B1E / #1A1B1E | pass |
| aa-dark settings | clean | 14 | 0 | "Back" #1A1B1E / #1A1B1E | pass |
| aa-dark today | clean | 9 | 0 | "FRI, 18 DECEMBER" #B0B4BA / #B0B4BA | pass |

- **iOS light A/A**: 15 pairs, all **0**.
- **iOS dark A/A**: 15 pairs, 13 at 0, two at **18** (`today`, the card `🏃, Morning run, Rest day…`: the 🏃 emoji drawn a few
  levels darker in one capture; the leaf is the whole card because the iOS tree has no element per item).
- Clean ports of the same runs: at most **35** (light, `Next month` chevron, as before) and **32** (dark, the same chevron).
- No clean or A/A pair exceeds the default of 64.

Reading it:

- **Clean pairs** (57: Streakly Compose, Flutter and SwiftUI light and dark, Driftnote SwiftUI and Compose, Streaks Expo,
  local and hosted): 44 read 0, the largest is **35** (SwiftUI `Next month`, a chevron drawn #CBCBCD where the original has
  #A8A8AA, a real but small difference the screen already passes with). The 98 of the Compose `habit` rows is the launcher
  picture of #462, not a port.
- **A/A, Android** (the same original captured in two runs on the same emulator image): 0 on four screens. `habit` (240) is not
  A/A: the Compose run's reference of `habit` is the launcher (#462).
- **Planted**: the muted letter reads 198 on Android (`c06`, `f06`), so 64 sits above the clean maximum with room and far
  below the catch. Other planted rows above 64 are on screens that already fail (a layout change moves content out of an
  element's box) or a changed text; the check adds a reason there, no verdict.
- **Not caught: `s03` on iOS.** The iOS hierarchy has no element for each week letter (the card's label lists them), so
  the leaf is the whole card; most of its solid ink still matches. The check cannot see a glyph that has no element of its
  own.
- **Not covered:** the A22 capture set (`streakly-compose-a22`, a local run with no element list kept) and every screen
  whose run kept no element list. Dark appearance is covered by one set (SwiftUI hosted dark).

Verdict flips of this change, re-judged offline: `c06` and `f06` go from pass to close (caught by the pre-registered rule);
no clean screen of those runs, no committed capture set (`node scripts/trust/rejudge-app.mjs`, 48 screens, 11 with element
frames: identical status and reasons) and no A/A pair changes. No pack is demoted.
