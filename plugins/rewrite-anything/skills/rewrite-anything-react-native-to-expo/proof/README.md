# Proof

coronika (bare React Native 0.63.4, MIT, pinned in [PREREG.md](PREREG.md)) against its Expo SDK 58 port
([`examples/coronika-expo`](../../../examples/coronika-expo)) on the hosted Android emulator (API 34 `google_apis` x86_64,
pixel_6), `android-proof.yml` from the lane branch, the original built in the job. Report:
[proof-report.v0.json](proof-report.v0.json) (run 50310693731, light, with the noise floor and the flows). Branch runs, not a
ledger entry. Only a run from `main` can be recorded.

Status: experimental, and **red**. The port does not pass its pre-registered criteria (26 of 26 screens, 26 of 26 checkpoints).

## Result (run 4: port commit `410e35b`, runs 50310693731 light and 50310708345 dark)

Noise floor of the original, 3 captures per screen: 100 % ink, 0 px, 0 dp on all 13 screens, light and dark.

| Screen | Light | Dark |
|---|---|---|
| export | **PASS** 99.28 % | **PASS** 99.14 % |
| encounter | CLOSE 98.64 % | CLOSE 98.36 % |
| ventilation | CLOSE 98.60 % | CLOSE 98.18 % |
| tips | CLOSE 98.30 % | CLOSE 97.61 % |
| overview | CLOSE 98.20 % | CLOSE 97.67 % |
| tip-not-feeling-well | CLOSE 98.20 % | CLOSE 96.79 % |
| day | CLOSE 97.31 % | FAIL 96.45 % |
| menu | CLOSE 96.66 % | FAIL 93.31 % |
| day-empty | FAIL 80.23 % | CLOSE 96.89 % |
| directory | FAIL 94.88 % | FAIL 90.41 % |
| settings | FAIL 93.51 % | FAIL 89.26 % |
| dashboard | FAIL 92.78 % | FAIL 89.42 % |
| legal | FAIL 71.57 % | FAIL 66.39 % |

Screens: 2 of 26 pass (1 light, 1 dark). Flows: every step of the 3 flows runs on the port in both appearances. 0 of 26
checkpoints pass.

What fails, measured in the frames:
- **Text width** (every CLOSE and FAIL screen, every checkpoint but one): each text element is 1.2 to 2.3 dp wider or narrower.
  Left edges and heights match. React Native 0.63 draws hinted, whole-pixel glyph advances and 0.88 draws linear ones
  ([mappings/text.md](../mappings/text.md), PORT-LOG entries 14 and 17). It is a known difference of the two engines. The port
  stays idiomatic and does not emulate the old engine, a maintainer decision. Whether the judge should treat it differently is
  issue #639, a policy question, not done.
- **Keyboard inset** (`new-person` 03-name-typed): with the emulator's hardware keyboard, the port's modal rises by the
  navigation bar's 24 dp. React Native 0.63 ignored keyboards under 60 dp (system-bars.05). A known difference.

Fixed on the way (PORT-LOG entries 11 to 19): the app exiting at start (tab `backBehavior` default), header bars (tab
`headerShown` default), every modal closing the app (`InteractionManager` removed in 0.88, vendored react-native-modal), a
helper view under its parent's background (negative `zIndex`), modals under the navigation bar, and the window height
(0.63 left out both bars).

Planted defects ([DEFECTS.md](DEFECTS.md), run 50333197996): **14 of 16 caught** by the pre-registered rule, 2 missed (d07 is a
no-op on its screen, d12 fails by ink outside its region). The faithful port passes only `export`, so on 12 screens a defect adds
to an existing text-width failure; on the one passing screen 1 of 1 is caught. Two earlier defect runs are void (PORT-LOG 20, 21).

## Known difference: text width (issue #639, open)

React Native 0.63 draws text with hinted, whole-pixel glyph advances and React Native 0.88 with linear ones, so every text
element of the port is 1.2 to 2.3 dp wider or narrower than the original's while left edges and heights match
([mappings/text.md](../mappings/text.md), PORT-LOG entries 14 and 17). No application or Expo setting changes it, and the port
does not emulate the old engine. The judge still counts it: the ledger run from `main`
([50351291496](https://github.com/farisbasha/rewrite-anything/actions/runs/50351291496)) fails, and the pack stays
experimental. Whether the judge should allow for a documented text-engine change is
[issue #639](https://github.com/farisbasha/rewrite-anything/issues/639), a policy question nobody has decided.

## The text-box waiver is off (19 Dec 2026)

The ledger run's report lists the judge's built-in waiver `text-box-rule`, with a reason that named SwiftUI. It was not a pack
setting: every app report carried it. The rule lets a text element pass the frame check when its origin and height match but
its width differs, because React Native reports a stretched text box and SwiftUI, Compose or Flutter the glyph box. Here both
sides are React Native, so that reason does not hold, and the rule only hid four text elements of the text-width difference
above (day-empty 1, overview 2, menu 1, all narrower in the port). The config now sets `"textBoxRule": false`.

Re-scored from the counts in the ledger report (run 50351291496), with the same scoring code: the four elements count as off.
overview keeps 18 of 22 elements within 2 dp (0.82, the close line is 0.8) and stays CLOSE; menu keeps 12 of 13 and stays
CLOSE; day-empty was already FAIL; export, the one passing screen, had no such element. **No verdict changes: 1 of 13.** The
next ledger run will show it.

## Known difference: keyboard inset

With the emulator's hardware keyboard, the port's modal on `new-person` 03-name-typed rises by the navigation bar's 24 dp.
React Native 0.63 ignored keyboards under 60 dp (system-bars.05); 0.88 does not. The checkpoint fails and is counted.

## Not covered

- Everything under "Not compared" in PREREG.md: the About and Welcome screens, the Splash screen, scrolling, the contacts import
  (a system dialog), the export files and the share sheet, scheduled notifications and taps on them, the running ventilation timer,
  other languages and RTL, font scale, rotation, iOS, a physical phone.
- The status-bar strip: the port shows the window's teal on every screen where the original showed each screen's background
  (system-bars.04). The driver masks the status bar, so no number shows it.
- Behaviour with a soft keyboard (the emulator has a hardware keyboard) and React Native 0.88's keyboard events in general.
- The push-notification, contacts and file wrappers (`src/notifications.js`, `importPersons.js`, `src/fs.js`) are built and
  bundled but not exercised by any screen or flow.
- A ledger run on `main` (needs this pull request and #630 merged).
