# One layout defect, four ink scores: Streakly Settings (17 Dec)

Question (ink-consistency lane): on Streakly Settings the SwiftUI port (verified) and the Flutter port on iOS (PR #287)
both have the **same** layout defect. Below y ≈ 1060 px the port sits 1 px too high, and from y ≈ 1575 px 2 px too high.
The four ink scores were 95.81 (Flutter dark, fail), 98.94 (SwiftUI light, pass), 99.85 (SwiftUI dark, pass) and 99.87
(Flutter light, pass). Is the judge measuring a real difference, or scoring the same defect inconsistently?

**Answer: inconsistent, for two reasons. Neither is that "the screens really differ that much".**

1. **Wrong flats.** The SwiftUI dark run was judged with the light theme's flat colours. With its own dark flats it
   scores **95.51**, close to Flutter dark's 95.81.
2. **Light mode cannot see the defect.** A card edge 1 px out of place counts in dark (card `#1A1B1E` on `#000000`) and
   does not count in light (card `#F0F0F3` on `#FFFFFF`). The light pair sits below pixelmatch's colour threshold; the
   dark pair sits just above it. When the edge rows do count, each full-width row costs about a point, because the ink
   denominator is only about 3 % of the screen.

The judge is unchanged by this note: thresholds, defaults and committed tables are untouched. The proposed fixes stay
off by default (see the end). Everything below was re-run offline from the raw captures on the fb box (`node:22`, the
judge at `main` 9c54bfe7). Each set reproduces its recorded ink, content, diff and ink-pixel counts exactly.

## The captures

| Pair | Original | Port | Flats used by the judge |
|---|---|---|---|
| SwiftUI light | `examples/streakly-swiftui/trust/recorded/settings` (local, iOS 26.4, 12 Dec) | same folder | `#FFFFFF #F0F0F3 #E0E1E6` (light) |
| SwiftUI dark | `examples/streakly-swiftui/proof-hosted/dark/captures/settings` (ios-proof run 49833826615) | same folder | **`#FFFFFF #F0F0F3 #E0E1E6` (light)** |
| Flutter light | ios-proof run 49933919609, artifact `ios-proof-board`, `runs/settings/0001` | same | `#FFFFFF #F0F0F3 #E0E1E6` |
| Flutter dark | ios-proof run 49936539626, artifact `ios-proof-board`, `runs/settings/0001` | same | `#000000 #1A1B1E #2E3135` (dark) |

**The original side is the same capture in each mode.** The light originals of SwiftUI and Flutter are byte-identical
(sha1 `f59dae0b…`). The Flutter light run captured its original fresh, on the newest runtime of the hosted runner (its
"Capture the original" step), and got the same bytes as the 12 Dec local iOS 26.4 recording. The dark originals are
also byte-identical (sha1 `6de1a41c…`). Every difference between the four scores therefore comes from the port
captures and from how the judge counts.

## Per pair, step by step

Columns: counted = pixels pixelmatch marks red at threshold 0.1. AA = pixels it marks yellow (anti-aliasing, never
counted). Flat→flat = counted pixels that are an exact flat colour (±6) in both captures. Ink px = the ink denominator:
pixels that are not a flat colour in at least one capture.

| Pair | Counted | of which flat→flat | AA (yellow) | Ink px | Ink % | Content % |
|---|---:|---:|---:|---:|---:|---:|
| Flutter dark (dark flats) | 3,644 | 3,540 | 3,034 | 86,898 | **95.81** | 99.86 |
| SwiftUI dark as recorded (light flats) | 3,924 | 0 (no light flat on a dark screen) | 7,186 | 2,649,962 | **99.85** | 99.85 |
| SwiftUI dark, its own dark flats | 3,924 | 3,480 | 7,186 | 87,391 | **95.51** | 99.85 |
| SwiftUI light | 835 | 0 | 10,491 | 78,574 | **98.94** | 99.93 |
| Flutter light | 102 | 0 | 2,884 | 76,624 | **99.87** | 99.99 |

### Where the defect is, and how much of each score it explains

A row-by-row search for the vertical offset finds the same two segments in all four ports:

- Flutter light: 0 px down to y 1069, −1 px for y 1070–1574, −2 px from y 1575.
- Flutter dark: the same, with the steps at y 1076 and 1578.
- SwiftUI: the same −1 and −2 segments, starting at y 1061–1070 and y 1560–1575.

Undoing **only those two shared segments** in the port:

| Pair | Counted before | after | Caused by the shared defect | Ink after |
|---|---:|---:|---:|---:|
| Flutter dark | 3,644 | 5 | 3,639 | 99.99 |
| SwiftUI dark (dark flats) | 3,924 | 382 | 3,542 | 99.56 |
| SwiftUI light | 835 | 602 | 233 | 99.23 |
| Flutter light | 102 | 3 | 99 | 100 |

So the defect costs 4.18 points in Flutter dark, 4.05 in SwiftUI dark (dark flats), 0.29 in SwiftUI light and 0.13 in
Flutter light. The rest of SwiftUI light's loss (602 counted pixels, 508 of them above y 1070) is **not** this defect.
It is other glyph-edge differences in the upper half; that split comes from the measurement, and their cause is not
diagnosed here. <!-- YELLOW -->

### The other steps of the judge

- **Ignore mask:** the same in all four pairs (top 186 px, bottom 102 px). The defect is inside the compared area.
- **Clusters:** `largestClusterPx` is 0 in all four. A cluster is built from pixels whose whole 3x3 neighbourhood is
  counted, and a 1-2 px row never survives that. By design the cluster check cannot see this defect, the surface check
  cannot either (it needs a uniform 5x5 area), and a 1 px offset is far inside the 2 pt frame tolerance. Ink is the only
  check that can fire, and in light it has nothing to count.
- **Noise floor:** zero. Three hosted light captures of the original compared with each other give 100 % ink on Settings
  (`examples/streakly-swiftui/trust/noise-floor-hosted.json`, run 49715778179). The dark report says "not measured", but the
  dark original is byte-identical between two independent runs. None of the four scores contains noise.

### Mechanism 1: the card edge crosses pixelmatch's line in dark only

The shifted rows are long, full-width surface edges: card bottom at y 1128, card top at y 1176 and the second card's
bottom at y 1626–1627. The About card's divider (y 1428, inside the card) also moves; the Reminders divider (y 929) sits
above the shift and does not. At each one the original shows one flat colour and the
port the next one. pixelmatch counts a pixel when the YIQ distance exceeds 35215 × 0.1² = 352 and the pixel does not
look like anti-aliasing. For a hard edge moved by 1 row (synthetic check, 40 px wide):

| Surface pair | YIQ distance | Counted per 40 px row |
|---|---:|---:|
| `#000000` ↔ `#1A1B1E` (dark page ↔ card) | 370 | 40 |
| `#1A1B1E` ↔ `#2E3135` (dark card ↔ divider) | 235 | 0 |
| `#FFFFFF` ↔ `#F0F0F3` (light page ↔ card) | 109 | 0 |
| `#F0F0F3` ↔ `#E0E1E6` (light card ↔ divider) | 115 | 0 |

The dark card is 18 units above the line and the light card 243 units below it. The same 1 px card shift is about
3,500 counted pixels in dark and zero in light. Nothing about the screens differs: the defect is identical and the
light card edge is faint, but it is a visible edge.

### Mechanism 2: the ink denominator is small, so one surface row costs about a point

`inkMatch = 100 − counted / inkPx`, where `inkPx` counts only pixels that are not a flat colour in at least one capture.
On Settings that is about 87,000 px, roughly 3 % of the compared area. A counted card-edge pixel costs exactly what a
counted glyph pixel costs (1/86,898). The edge pixels simply arrive in full-width rows: one 831 px row is about 0.96
points. Leaving them out of the denominator matters little: putting the 3,540 flat→flat pixels into it would give
3,644 / 90,438 = 95.97 instead of 95.81. The size of the drop comes from mechanism 1, which decides whether those rows
count at all. One side remark: because the numerator can hold surface pixels the denominator never sees, ink can go below
zero. A whole surface in the wrong colour, measured with the option below, reaches −477 %. That case already fails
through the surface check.

### Mechanism 3: SwiftUI dark was judged with the light flats

ios-proof run 49833826615 ran the light config (`examples/streakly-swiftui/rewrite-anything.config.json`) with
`appearance: dark`. Its report lists the light flats. The `rewrite-anything.dark.config.json` with the dark flats
already existed at that commit, but the run did not use it. On a dark screen the light flats cover 0.2–1.6 % of the
compared area, so almost every pixel became "ink". `inkPx` = 2,649,962, and ink equals content equals masked match
(99.85 / 99.85 / 99.85). The ink score then measures nothing more than raw match.

Re-judged with the dark flats, the five hosted-dark screens give:

| Screen | Recorded | Dark flats: ink, verdict |
|---|---|---|
| settings | pass 99.85 | **95.51, fail** |
| new | pass 100 | 99.96, pass |
| edit | pass 100 | 99.95, pass |
| today | pass 99.93 | 98.89, pass (largest cluster 120 px²) |
| habit | pass 99.98 | 99.78, pass |

**Correction (17 Dec):** the committed hosted-dark proof of `expo-to-swiftui`
(`examples/streakly-swiftui/proof-hosted/dark`) says Settings passes. With the dark flats its own config declares,
Settings fails at 95.51; the other four screens pass. That report is left as recorded (it is the run's output) and this
note is the correction.

## Verdict: inconsistent, not measuring correctly

The same defect (card and divider edges 1–2 px up) is invisible in light, counts in dark, and in dark each
counted edge row costs about a point. Within a mode, with the right flats, the judge is consistent:

- Dark: Flutter 95.81 and SwiftUI 95.51, both fail.
- Light: Flutter 99.87 and SwiftUI 98.94, both pass. Neither light score sees the defect; SwiftUI light is lower
  because of unrelated glyph edges above y 1070.

The dark score is closer to the truth about this screen: both ports really are 1–2 px short after the chevron rows
(see the layout section below).

## Proposed fixes (both stricter only; measured, not adopted)

### Fix A: a flats guard (proposed)

Fail a comparison, with a config error, when **none** of the declared flats is within the flat tolerance of a dominant
colour (≥ `autoFlatMinShare`, 10 %) of either capture. No new number is involved. On every committed set
(`flat-swap-rejudge.json`, column `flatsMismatch`), it fires on exactly the five hosted-dark SwiftUI screens and on no
other screen. A guard that unions declared and auto flats was rejected: it changes `inkPx` on most screens (Today gains
`#F6F6F8`), so no committed set would reproduce any more.

### Fix B: count flat swaps (`countFlatSwaps`, judge option, default off)

Also count a pixel that is one flat colour in one capture and a **different** flat in the other, where the two flats
differ by more than the flat tolerance. pixelmatch's threshold and AA heuristic are not applied to that pixel.

- **Intent:** a pixel that is an exact flat colour in both captures is not a mid-tone blend. On Settings these pixels
  are the moved card edges. The re-judge below measures what they are on other screens; there they are not all surface
  edges.
- **Effect:** it only adds counted pixels, never removes one. Light and dark now count the same card shift the same
  way.
- **Honest label:** this bypasses pixelmatch's threshold for one class of pixels, so in substance it is a threshold
  change and is governed as one.

Selftest, the committed fixture (5 clean SwiftUI light pairs, 27 planted defects, 115 trials), before and after:

| | off (current judge) | `countFlatSwaps` |
|---|---:|---:|
| Planted caught | 82 / 115 | 90 / 115 |
| Benign false alarms | 4 / 15 | 6 / 15 |
| Clean pairs failing | 0 / 5 | **1 / 5** (Settings 98.94 → 90.31) |
| Real earlier defects caught | 6 / 6 | 6 / 6 |

Most of the gain is not real. The clean Settings pair carries this very defect, so with the option on it fails by
itself. Every planted trial on Settings becomes "caught", and the two new benign false alarms (`benign-text-box`,
`benign-status-bar`) are Settings trials too. Outside Settings, the real gains are:

- **Hairline border missing** (`border-removed`), the judge's known 0/3 blind spot: now caught on Edit (pass → ink
  97.64) and on Today (pass → 96.0).
- Several trials that were already failing as `close` now fail as `fail`.
- No trial lost a catch, and no planted defect went from caught to missed.

Re-judge of every committed capture set and the two Flutter iOS pairs ([`flat-swap-rejudge.json`](flat-swap-rejudge.json);
pixel checks only: ink, cluster and surface). The last three rows are the workflow-artifact pairs, which are not committed.

| Set | Screen | Declared flats cover (orig / port) | Guard (A) | Current judge | `countFlatSwaps` (B) |
|---|---|---|---|---|---|
| streakly-swiftui-local | settings | 97.2 / 97.2 % | ok | 98.94 pass | +6781 px, 90.31 fail **flip** |
| streakly-swiftui-local | new | 92.7 / 92.7 % | ok | 99.83 pass | +665 px, 99.49 pass |
| streakly-swiftui-local | edit | 92.8 / 92.8 % | ok | 99.82 pass | +678 px, 99.48 pass |
| streakly-swiftui-local | today | 93.1 / 93.1 % | ok | 98.93 pass | +610 px, 98.61 pass |
| streakly-swiftui-local | habit | 89.4 / 89.4 % | ok | 99.67 pass | +770 px, 99.4 pass |
| streakly-swiftui-hosted-dark | settings | 1 / 1 % | fires | 99.85 pass | +282 px, 99.84 pass |
| streakly-swiftui-hosted-dark | new | 0.2 / 0.2 % | fires | 100 pass | +112 px, 99.99 pass |
| streakly-swiftui-hosted-dark | edit | 0.3 / 0.3 % | fires | 100 pass | +132 px, 99.99 pass |
| streakly-swiftui-hosted-dark | today | 1.6 / 1.6 % | fires | 99.93 pass | +53 px, 99.92 pass |
| streakly-swiftui-hosted-dark | habit | 0.8 / 0.8 % | fires | 99.98 pass | +250 px, 99.97 pass |
| streakly-compose-a22 | settings | 97.3 / 97.3 % | ok | 99.49 pass | +3066 px, 94.72 fail **flip** |
| streakly-compose-a22 | new | 92.4 / 92.4 % | ok | 98.64 pass | +7327 px, 94.74 fail **flip** |
| streakly-compose-a22 | edit | 92.4 / 92.4 % | ok | 98.87 pass | +7327 px, 94.93 fail **flip** |
| streakly-compose-a22 | today | 93.9 / 93.9 % | ok | 99.95 pass | +562 px, 99.57 pass |
| streakly-compose-a22 | habit | 89.7 / 89.7 % | ok | 99.8 pass | +1073 px, 99.37 pass |
| streakly-compose-emulator | settings | 97.6 / 97.5 % | ok | 99.46 pass | +1886 px, 96.41 fail **flip** |
| streakly-compose-emulator | new | 93.5 / 93.5 % | ok | 99.96 pass | +7170 px, 95.63 fail **flip** |
| streakly-compose-emulator | edit | 93.5 / 93.5 % | ok | 99.93 pass | +7170 px, 95.57 fail **flip** |
| streakly-compose-emulator | today | 94.7 / 94.7 % | ok | 99.78 pass | +1109 px, 98.94 pass |
| streakly-compose-emulator | habit | 87.9 / 87.8 % | ok | 99.81 pass | +1194 px, 99.42 pass |
| streakly-flutter-emulator | settings | 97.6 / 97.6 % | ok | 97.4 fail | +999 px, 95.87 fail |
| streakly-flutter-emulator | new | 93.5 / 93.5 % | ok | 99.62 pass | +5150 px, 96.53 fail **flip** |
| streakly-flutter-emulator | edit | 93.5 / 93.6 % | ok | 99.33 pass | +5106 px, 96.26 fail **flip** |
| streakly-flutter-emulator | today | 94.7 / 94.8 % | ok | 99.08 pass | +1417 px, 98.04 fail **flip** |
| streakly-flutter-emulator | habit | 87.9 / 87.9 % | ok | 99.17 pass | +1760 px, 98.6 pass |
| driftnote-swiftui-hosted-light | notes | 93.7 / 93.9 % | ok | 99.9 pass | +14672 px, 91.24 fail **flip** |
| driftnote-swiftui-hosted-light | search | 94.3 / 94.2 % | ok | 99.79 pass | +1689 px, 98.71 pass |
| driftnote-swiftui-hosted-light | sync | 79.5 / 79.5 % | ok | 99.96 pass | +396 px, 99.89 pass |
| driftnote-swiftui-hosted-light | settings | 95.3 / 95.3 % | ok | 99.98 pass | +64 px, 99.93 pass |
| driftnote-swiftui-hosted-light | editor | 98.2 / 98.2 % | ok | 99.18 pass | +56 px, 99.06 pass |
| driftnote-swiftui-hosted-light | history | 84 / 84 % | ok | 99.08 pass | +717 px, 98.91 pass |
| driftnote-swiftui-hosted-light | trash | 98.1 / 98 % | ok | 99.44 pass | +478 px, 98.55 pass |
| driftnote-compose-emulator | notes | 92.6 / 92.8 % | ok | 99.49 pass | +11228 px, 93.63 fail **flip** |
| driftnote-compose-emulator | search | 93.8 / 93.9 % | ok | 99.35 pass | +12242 px, 91.66 fail **flip** |
| driftnote-compose-emulator | sync | 81.3 / 81.4 % | ok | 99.6 pass | +2730 px, 99.01 pass |
| driftnote-compose-emulator | settings | 95.9 / 95.9 % | ok | 99.38 pass | +11216 px, 88.92 fail **flip** |
| driftnote-compose-emulator | editor | 98.1 / 98.4 % | ok | 99.74 pass | +348 px, 99 pass |
| driftnote-compose-emulator | history | 84.4 / 84.7 % | ok | 99.51 pass | +6477 px, 97.87 fail **flip** |
| driftnote-compose-emulator | trash | 97.8 / 98 % | ok | 99.97 pass | +1362 px, 97.57 fail **flip** |
| extra (not committed) | flutter-ios-light-settings | 97.2 / 97.2 % | ok | 99.87 pass | +6249 px, 91.71 fail **flip** |
| extra (not committed) | flutter-ios-dark-settings | 96.8 / 96.8 % | ok | 95.81 fail | +2235 px, 93.23 fail |
| extra (not committed) | swiftui-hosted-dark-settings-darkflats | 96.8 / 96.8 % | ok | 95.51 fail | +2426 px, 92.73 fail |

**Result of the re-judge.** Of the 39 committed screens, Fix B would flip **16 from pass to fail**:

- the SwiftUI light Settings (the defect above);
- 6 of the 10 Streakly Compose screens (A22 and emulator Settings, New and Edit);
- 3 Flutter emulator screens (New, Edit, Today);
- Driftnote SwiftUI Notes;
- 5 of 7 Driftnote Compose screens.

It adds up to 14,672 counted pixels on a screen. Most of these are 1 px surface-edge placements at the Android emulator's
2.625x scale and on SwiftUI. In light mode they were below pixelmatch's line, exactly like the Streakly card edge, so the
same blindness hides them all. It flips no fail to pass, and the Flutter iOS light Settings goes from 99.87 pass to
91.71 fail. **Fix B is consistent but not adoptable as it stands.** It would demote `expo-to-swiftui` and every Compose
set at once, and the selftest's clean fixture would fail. It stays a research option, off by default
(`RWA_SELFTEST_FLAT_SWAPS=1 rwa selftest`; `node scripts/trust/flat-swap-rejudge.mjs`). A version that only counts
long runs of swapped pixels would need a new, calibrated number: that is an RFC, not this note.

Fix A is clean: it fires on the five mis-configured hosted-dark screens and on nothing else.

### Adoption rule

- **Fix A** can be adopted once the hosted-dark SwiftUI set is re-run with its dark config. Until then it would turn
  `check-captures` red on a run that was mis-configured, not mis-judged.
- **Fix B** cannot be the default while a clean selftest pair carries the defect it exists to catch. It becomes
  adoptable when:
  - the SwiftUI port's Settings is fixed and re-recorded (the fixture must pass cleanly again);
  - a fresh selftest shows no new benign false alarm outside the probes;
  - every pass-to-fail flip in the table above is either fixed or listed in the pull request with the demotion clock
    started (`docs/policies/judge-changes.md` rules 3–5).

  A Flutter pass caused by it is impossible by construction.

Rejected: dropping flat→flat pixels from the numerator. It would make Flutter dark pass (95.81 → 99.88), which loosens
the judge and blinds it to moved surfaces.

## The layout cause (for the port lanes)

**React Native makes the chevron text one pixel taller than its `lineHeight`.** Before rounding a measured text up to the
pixel grid, React Native adds 0.001 pt:

```cpp
// react-native 0.88.1, ReactCommon/react/renderer/textlayoutmanager/TextMeasurementRounding.h
.height = std::ceil((size.height + kEpsilon) * pointScaleFactor) / pointScaleFactor,   // kEpsilon = 0.001
```

A height that is already a whole number of pixels therefore gains one. Its comment says so: such a value "gains one extra
physical pixel". The chevron is `fontSize: 22, lineHeight: 24` (TanturliMatteo/streakly @ `06649b9d`,
`src/components/settings-screen.tsx`): 24 pt = 72 px, so RN reports 73.

Measured on the original's 3x light capture (x = 700 px), from below the divider to the end of the card fill:

| Card | Original | SwiftUI and Flutter ports | Styles add up to |
|---|---:|---:|---:|
| Reminders (below y 929) | 199 px | 198 px | 24 + 48 + 72 + 54 = 198 px |
| About (below y 1428) | 199 px | 198 px | 198 px |

The terms are the divider's bottom margin (8 pt), the row's vertical padding (2 × 8 pt), the chevron line (24 pt) and
the card padding (18 pt). With 73 px for the chevron line the sum is 199 in both cards. The second card inherits the first
card's missing pixel, which is why the offset grows from 1 to 2 px.

Why nothing else on the screen moves: the other texts have no `lineHeight`, and their natural heights are not whole
pixels, so the 0.001 changes nothing. Ruled out from the source: a card border (there is none), the hairline divider (1 px,
above the shift) and `PressableScale` (only a `transform`, which does not take part in layout).

For the ports (not changed here, other lanes own them):

- **SwiftUI.** `rnCeil` in `RNLayout.swift` *subtracts* 0.001 before rounding up, the opposite of RN. The Settings row also
  leaves out `lineHeight: 24` and pins the chevron with `.frame(height: 24)`. That fixes the row at 120 px and also draws
  the chevron 3 px too low: rows 1006-1033 against 1003-1030 in the original, in light and dark.
- **Flutter.** Commit `63974315` hard-codes the extra pixel for this one row. The general rule is one pixel for any text
  whose height is already whole pixels.

The pack rule is `text.11` in `packs/expo-to-swiftui/mappings/layout-rules.md`. The source and the original capture support
it; no port has been re-run with it yet. Only react-native 0.88.1 was read, so check the header on other versions.
