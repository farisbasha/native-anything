# Proof

Experimental. What was measured, once, on one sample. Written 15 December 2026.

- Original: `shiyi-math-practice` (MIT), built with Vite, captured by `rwa web capture` in headless Chrome,
  mobile emulation 384 x 762 dp at 2.8125x (the app area of the test phone), frozen clock, seeded random, animations off.
- Port: [shiyi-expo](../examples/shiyi-expo), Expo SDK 58 in Expo Go 58.0.7 (development bundle, not a standalone
  build), on a Samsung SM-A226B (1080 x 2408, 450 dpi, Android 13, light mode, default font scale).
- Check: `rwa web compare`, default tolerances: position 8 dp by edge, text size 15 %, control size 10 %, +4 dp slack,
  colour distance 14 (CIE76), colours and text frames read from the screenshots.

## Result

| State | Verdict | Matched items | Worst position | Worst text size | Worst colour |
|---|---|---|---|---|---|
| home | PASS | 11 of 11 | 6.8 dp | 9 % | 1 |
| daily | PASS | 11 of 11 | 3.2 dp | 13 % | 1 |
| special | PASS | 11 of 11 | 2.8 dp | 6 % | 1 |
| special-session | PASS | 11 of 11 | 2.9 dp | 13 % | 1 |
| mistakes | PASS | 9 of 9 | 5.3 dp | 6 % | 1 |

Noise floor (same app captured twice): web 0 unmatched items and 0 difference; Android 0 unmatched items and
0 difference. Tolerances stayed at the defaults. A second full run gave the same numbers.

## Seeded defects

Ten defects, one at a time, built into the port and captured on the phone (home state):

| Defect | Caught | Finding kinds |
|---|---|---|
| missing text | yes | missing, extra, position |
| changed text | yes | text |
| missing control | yes | missing, extra, position |
| extra text | yes | missing, extra, position |
| swapped order of two cards | yes | position, order, relation |
| block shifted 40 dp | yes | missing, position |
| title 35 % larger | yes | missing, size, position |
| control 40 % shorter | yes | extra, position, size, relation |
| wrong text colour | yes | color |
| wrong card background | yes | background |

The faithful port produced no finding in any of the five states. The wrong card background (distance 19) was caught
only because it is above the tolerance of 14; a closer shade passes.

## Limits

- One sample, one phone, one font. Another Android device with another system font changes text widths.
- Chrome against Android only. Mobile Safari and iOS are not measured.
- First viewport only; no scrolling, dark mode, animation or behaviour.
- The Android tree has no painted boxes, font sizes or headings.
- The comparator was adjusted after the first native capture. Each change fixed a measurement error seen on this
  sample; none changed a tolerance. Changes: text frames are the drawn ink instead of layout boxes; position is judged
  by edge instead of centre; symbol-only glyphs are not compared on size; colours are sampled around the ink; a
  React Native control name's ", " separators and the U+FE0E selector are ignored; any uiautomator node with text
  counts as text; items touching the bottom of the visible area are skipped; the web driver restarts the random
  sequence after load. The mutation table above was run after the last change. Because the comparator was tuned on
  this sample, a second sample is the next test.

---

## Second sample: notes-expo (react-router, five routes)

Written 16 December 2026. The comparator was tuned on the first sample (above), so this run is the test of whether it
generalises. **No comparator, threshold or driver change was made for this run**: the build under test is `main` at
`b291914` (the structural comparator and web driver as they were after the first sample). Anything that failed was
recorded; the port was fixed, never the comparator.

### What was measured

- Original: [sherksiva/reacttsnotpad](https://github.com/sherksiva/reacttsnotpad), pinned at commit
  `3097a0c9398632a3f9751bfddfdce4870deecd56`, licence file checked (MIT, copyright 2025 SivaprakashRaman). Vite 7, React 19,
  react-router-dom 7, react-bootstrap, react-select, react-markdown, notes and tags in `localStorage`. No backend, no keys,
  no images. Built (`npm ci && npm run build`) and captured on the Linux box, never on the owner's Mac.
- Port: [notes-expo](../examples/notes-expo), Expo SDK 58 with Expo Router (five routes: `/`, `/new`, `/:id`, `/:id/edit`, plus a
  redirect for unknown paths), in Expo Go 58.0.7 with a development bundle served by Metro on the Linux box, on the same Samsung
  SM-A226B as the first sample (1080 x 2408, 450 dpi, Android 13, light mode, font scale 1.0).
- Capture: `rwa web capture` in headless Chromium 1254 (Playwright build) on the Linux box, mobile emulation 384 x 762 dp at
  2.8125x, frozen clock, seeded random, animations off. The Linux box has no Roboto; Chrome is pointed at the phone's own
  `Roboto-Regular.ttf` (pulled from `/system/fonts`) through a fontconfig file so `system-ui` resolves to the same family as on the
  phone. Without it the web falls back to Noto Sans (see the font result below).
- Seven states, each from a fresh page load: `list-empty` (`/`), `new` (`/new`), `new-filled` (the form with a title and a text typed),
  `list` (one note saved, back on `/`), `detail` (`/:id`), `edit` (`/:id/edit`), `tags-modal` (the "Edit Tags" dialog open on
  top of `/`). Element trees of both sides are in [notes-expo/captures](notes-expo/captures) (screenshots are not committed to keep the pack small). Flow: [flows/flow.json](../examples/notes-expo/flows/flow.json). Local state: the port keeps the same `NOTES` and `TAGS`
  in AsyncStorage, cleared at start in test builds.
- Check: `rwa web compare`, default tolerances (position 8 dp by edge, text size 15 %, control size 10 %, +4 dp, colour 14).

### Result: C1 faithful port

**Seven of seven states FAIL, on one finding kind only: `role`.** Everything else is inside the floor.

| State | Verdict | Matched items | Worst position | Worst text size | Worst colour | Findings |
|---|---|---|---|---|---|---|
| list-empty | FAIL | 11 of 11 | 1.8 dp | 2 % | 0 | role: "Create Note" link vs button |
| new | FAIL | 12 of 12 | 1.4 dp | 1 % | 0 | role: "Cancel" |
| new-filled | FAIL | 12 of 12 | 1.4 dp | 1 % | 0 | role: "Cancel" |
| list | FAIL | 12 of 12 | 1.8 dp | 2 % | 0 | role: "Create Note", "Groceries" |
| detail | FAIL | 7 of 7 | 1.4 dp | 2 % | 0 | role: "Edit", "Back" |
| edit | FAIL | 12 of 12 | 1.4 dp | 2 % | 0 | role: "Cancel" |
| tags-modal | FAIL | 13 of 13 | 7.9 dp | 3 % | 0 | role: "Create Note" |

Coverage of the original's texts and controls is 100 % in every state; worst control size difference 7.5 % (floor 10 %); the
tags-modal worst position, 7.9 dp, is 0.1 dp inside the 8 dp floor.

The `role` finding is real, not noise: the web draws `<Link to=...><Button/></Link>` as an anchor wrapping a button, so the
original has a link node and a button node. The Android tree of the port has no link role (`uiautomator` reports a clickable
`android.view.View`, which the adapter reads as a button), so every anchor-wrapped control and every card that is a link is
reported as "a link in the original and a button in the port". Nothing in the port can change that: a Pressable with
`accessibilityRole="link"` was tried (that is the port as measured) and the dump does not carry it. Verdict for C1: **FAIL**,
and the cause is a limit of the Android source (`uiautomator`), not of the port's layout, text or colours.

For reference, the first full capture of the port (before three port fixes) failed on more:
[first-capture-compare.txt](notes-expo/first-capture-compare.txt). The port fixes, none of which touched the comparator:
1. React Native `Modal` is a separate Android window; the dump contained only the dialog, so the whole page behind the "Edit Tags"
   dialog was reported missing (tags-modal coverage 15 %). The dialog became an overlay in the same screen.
2. A React Native `Text` stretches to its column, so the "Name" and "Tags" labels of two columns merged into one "Name Tags"
   item (missing and extra findings in five states). `alignSelf: 'flex-start'` fixed it.
3. The dropdown's text input and chevron were wrapped in a Pressable that the dump reported as a button named "Select" (extra
   control). It became a plain View with a touch handler.
After them: the findings above.

### Noise floor (C3)

Same app captured twice: web 0 unmatched items and no difference in any of the seven states; Android (`and-a`, `and-b` = the
second and a third full capture) 0 unmatched items and no difference. The faithful compare with `--noise` for both sides keeps the
same verdicts; tolerances are not widened. (A second full capture of the port gave the same verdicts and numbers as the
first.)

### Font check

The Linux box's default `system-ui` is Noto Sans. Compared against the phone, with the web captured in Noto Sans instead of
Roboto, the numbers are slightly worse (worst text size 7 %, still inside 15 %), and the verdicts are the same: only `role`
findings. So on this sample the font difference alone is inside the floor; the Roboto capture is used because the rest of the
floor should not be spent on it.

### Seeded defects (C2)

Ten defects, one at a time, built into the port (`EXPO_PUBLIC_RWA_DEFECT`, see `app/index.tsx`) and captured on the phone in the
`list` state (a note exists, so heading, controls, labels and a card are all on screen). A defect counts as caught when a finding
of the expected kind appears and names the element; the `role` findings of the faithful baseline are ignored for scoring.

| Defect | Caught | Expected kind | Finding kinds (besides role) | Named element |
|---|---|---|---|---|
| missing text | yes | missing | missing, position | "You can filter list via name and tags" |
| changed text | yes | text | text | the same heading |
| missing control | yes | missing | missing, size, position | button "Edit Tags" |
| extra text | yes | extra | extra, position | "Beta" |
| swapped order of two buttons | yes | order, position | position, order | "Edit Tags" |
| block shifted 40 dp | yes | position | position | "You can filter list via name and tags" |
| title larger (40 dp) | yes | size | size, position | "Your Notes List" |
| control shorter (28 dp) | yes | size | size | "Edit Tags" |
| wrong text colour | yes | color | color (dE 91) | "Your Notes List" |
| wrong control background ("Create Note" green) | yes | background | background (dE 121) | button "Create Note" |

**Ten of ten caught**, 0 missed; the reports are in [notes-expo/mutations](notes-expo/mutations). Every finding names the element, the measured value and a fix hint (C4). Removing or adding a block also reports the
`position` of everything below it, so one defect gives many findings; the kind that names the cause is always among them.

False positives: the faithful build produces no finding other than the `role` kind in any of the seven states. If `role` is
counted as a false positive, every state has one or two.

### What changed versus the first sample

| | shiyi-math-practice (sample 1) | notes-expo (sample 2) |
|---|---|---|
| Router | none (one HTML page, in-app state) | react-router, 5 routes, a layout route, a dialog |
| Controls | cards | buttons, anchors wrapping buttons, inputs, a textarea, a react-select |
| Text | CJK with ruby | Latin |
| Web UI kit | hand CSS | react-bootstrap (Bootstrap 5.3) |
| Phone | same | same |
| Faithful port | 5 of 5 pass | **0 of 7 pass, only `role` findings; geometry, size and colour inside the floor** |
| Noise | 0 / 0 | 0 / 0 |
| Seeded defects | 10 of 10 | 10 of 10 |
| Comparator changes needed | 9 (logged as deviations) | none made; one is proposed below |

### Does the comparator generalise?

Partly, and the part that did not is a single, named gap.

- **Held without any change:** text matching, reading order, the position by edge rule, size tolerances, the ink-based colour
  sampling, the noise floor (0 on both sides), the finding kinds and hints. Positions were within 1.8 dp everywhere except one dialog
  at 7.9 dp; text size within 3 %; colour distance 0 to 2. No new geometry, text-size or colour correction was needed.
- **Did not hold:** the role check. `uiautomator` cannot tell a link from a button, but the comparator compares roles and the web
  tree has links. On a router app, where every navigation control is a link, that makes every state fail even when the port is
  correct. This was invisible on the first sample because it has no links. It is a limit of the Android tree plus a comparator
  rule, not a threshold.
- Proposals (not applied; the rule for this run was no comparator changes): (1) treat link and button as the same family when
  either tree declares no link role (a capability flag like `boxes`/`headings`), as is already done for boxes; (2) find out whether the Android tree carries the link role at all (the adapter does not read a role description today),
  after which the rule would stand; (3) collapse an anchor that wraps a button into one control on the web side, since the user sees one control. Any of
  these needs the mutation table re-run on both samples.
- The comparator also did right, and unprompted: it caught the React Native `Modal` window problem as a coverage failure, it
  flagged the merged label items instead of passing them, and its hints named the right element in all ten seeded defects.
- Not tested by this run: more than two samples, other phones or fonts, iOS, scrolling, long lists, dark mode, animation.

### Limits

- Two samples, one phone, one font. The first-viewport rule means the `/:id` states show only what fits on screen.
- The react-select menu, the markdown renderer beyond a plain paragraph, tags on a note, delete, validation, hover and focus
  were not captured. The port's markdown and select are hand-made stand-ins (see the example's `MAPPING.md`).
- The web was captured on Linux with the phone's Roboto; Mobile Safari, WebKit and iOS are not measured.
- The Expo Go dev bundle, not a standalone build.
- Two other lanes used the same phone; the first full capture of this sample was interrupted once and redone (the logs of aborted
  runs are not kept).

---

## After sample 2: role precision (16 December 2026)

The comparator now compares link and button as one actionable family whenever a tree cannot tell them apart (Android
`uiautomator`), and records an info note "role precision limited by platform" (see [docs/web-to-expo.md](../../../docs/web-to-expo.md)).
Re-judged with the captures above, no new capture: sample 1 (trees and screenshots, 5 states) 5 of 5 pass; sample 2 (screenshots from the
fifth full capture, 7 states) 7 of 7 pass, worst position 7.9 dp (tags-modal), worst text size 3 %, colour dE 0. The comparator was changed
after sample 2 failed, so sample 2 is no longer an independent test. The recorded Android trees of sample 1 are in
[shiyi-expo/captures](shiyi-expo/captures); `test/role-families.test.ts` plants seven defects (including an actionable turned into static text and into
a text box) in every state of all recorded samples and requires every one to add a finding the faithful port lacks.
Not detectable by design now: a link that becomes a button or back, against Android.
