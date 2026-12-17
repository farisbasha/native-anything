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
| SwiftUI dark | `examples/streakly-swiftui/proof-hosted/dark-49833826615/captures/settings` (ios-proof run 49833826615) | same folder | **`#FFFFFF #F0F0F3 #E0E1E6` (light)** |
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
Flutter light (`node scripts/trust/ink-consistency.mjs` reproduces these numbers from committed files).

The rest of SwiftUI light's loss (602 counted pixels, 508 of them above y 1070) is **not** this defect:

- The SwiftUI chevron glyph is 3 px lower than the original's: rows 1006–1033 against 1003–1030, in light and dark; the
  Flutter chevron matches. Cause: see the layout section.
- The remaining differences are glyph edges in the Appearance card and the Reminders text (y 200–900, left half). They
  were already in the recorded run. A per-row offset search removes 677 of the 835 counted pixels, leaving 158, so most
  of them are 1 px vertical glyph placements, not shape differences. This pair is the 12 Dec local build of the port.

The "about 2,630 differing pixels" that a 1 px shift of the Flutter port removes in both modes are a different count: they
include the pixels that pixelmatch marks as anti-aliasing (yellow), which are never counted. 2,666 (light) and 2,820 (dark)
of those sit below the shift. That is why the same shift removes about 2,600 differing pixels in light but only 99
counted ones.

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
(then `examples/streakly-swiftui/proof-hosted/dark`) says Settings passes. With the dark flats its own config declares,
Settings fails at 95.51; the other four screens pass. That report is left as recorded (it is the run's output) and this
note is the correction.

**Update (17 Dec):** that run's files moved to `examples/streakly-swiftui/proof-hosted/dark-49833826615/` (unchanged). The
port was fixed with rule text.11 and re-run with the dark config: run 49987302292, 5 of 5, Settings 99.57; it is the committed
dark report in `examples/streakly-swiftui/proof-hosted/dark/`.

## Verdict: inconsistent, not measuring correctly

The same defect (card and divider edges 1–2 px up) is invisible in light, counts in dark, and in dark each
counted edge row costs about a point. Within a mode, with the right flats, the judge is consistent:

- Dark: Flutter 95.81 and SwiftUI 95.51, both fail.
- Light: Flutter 99.87 and SwiftUI 98.94, both pass. Neither light score sees the defect; SwiftUI light is lower
  because of unrelated glyph edges above y 1070.

The dark score is closer to the truth about this screen: both ports really are 1–2 px short after the chevron rows
(see the layout section below).

## Proposed fixes (both stricter only; measured, not adopted)

### Fix A: a flats guard (adopted 17 Dec)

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

Selftest, the committed fixture (5 clean SwiftUI light pairs, 27 planted defects, 115 trials), before and after
(`rwa selftest --compare docs/trust/selftest.json`; with the option off the run equals the committed table, exit 0):

| | off (current judge) | `countFlatSwaps` |
|---|---:|---:|
| Planted caught | 82 / 115 | 90 / 115 |
| Benign false alarms | 4 / 15 | 6 / 15 |
| Clean pairs failing | 0 / 5 | **1 / 5** (Settings 98.94 → 90.37) |
| Real earlier defects caught | 6 / 6 | 6 / 6 |

Most of the gain is not real. The clean Settings pair carries this very defect, so with the option on it fails by
itself. Every planted trial on Settings becomes "caught", and the two new benign false alarms (`benign-text-box`,
`benign-status-bar`) are Settings trials too. Outside Settings, the real gains are:

- **Hairline border missing** (`border-removed`), the judge's known 0/3 blind spot: now caught on Edit (pass → ink
  97.65) and on Today (pass → 96.0).
- Several trials that were already failing as `close` now fail as `fail`.
- No trial lost a catch, and no planted defect went from caught to missed.

Re-judge of every committed capture set and the two Flutter iOS pairs ([`flat-swap-rejudge.json`](flat-swap-rejudge.json);
pixel checks only: ink, cluster and surface). The last three rows are the workflow-artifact pairs, which are not committed.

| Set | Screen | Declared flats cover (orig / port) | Guard (A) | Current judge | `countFlatSwaps` (B): added px (in row runs of 20+ px), ink, verdict |
|---|---|---|---|---|---|
| streakly-swiftui-local | settings | 97.2 / 97.2 % | ok | 98.94 pass | +6735 (5558), 90.37 fail **flip** |
| streakly-swiftui-local | new | 92.7 / 92.7 % | ok | 99.83 pass | +654 (0), 99.5 pass |
| streakly-swiftui-local | edit | 92.8 / 92.8 % | ok | 99.82 pass | +667 (0), 99.48 pass |
| streakly-swiftui-local | today | 93.1 / 93.1 % | ok | 98.93 pass | +607 (0), 98.61 pass |
| streakly-swiftui-local | habit | 89.4 / 89.4 % | ok | 99.67 pass | +768 (40), 99.4 pass |
| streakly-swiftui-hosted-dark | settings | 1 / 1 % | fires | 99.85 pass | +282 (0), 99.84 pass |
| streakly-swiftui-hosted-dark | new | 0.2 / 0.2 % | fires | 100 pass | +112 (0), 99.99 pass |
| streakly-swiftui-hosted-dark | edit | 0.3 / 0.3 % | fires | 100 pass | +132 (23), 99.99 pass |
| streakly-swiftui-hosted-dark | today | 1.6 / 1.6 % | fires | 99.93 pass | +53 (0), 99.92 pass |
| streakly-swiftui-hosted-dark | habit | 0.8 / 0.8 % | fires | 99.98 pass | +250 (0), 99.97 pass |
| streakly-compose-a22 | settings | 97.3 / 97.3 % | ok | 99.49 pass | +3011 (2544), 94.81 fail **flip** |
| streakly-compose-a22 | new | 92.4 / 92.4 % | ok | 98.64 pass | +7279 (1683), 94.76 fail **flip** |
| streakly-compose-a22 | edit | 92.4 / 92.4 % | ok | 98.87 pass | +7279 (1683), 94.96 fail **flip** |
| streakly-compose-a22 | today | 93.9 / 93.9 % | ok | 99.95 pass | +510 (0), 99.6 pass |
| streakly-compose-a22 | habit | 89.7 / 89.7 % | ok | 99.8 pass | +1015 (519), 99.39 pass |
| streakly-compose-emulator | settings | 97.6 / 97.5 % | ok | 99.46 pass | +1826 (1668), 96.5 fail **flip** |
| streakly-compose-emulator | new | 93.5 / 93.5 % | ok | 99.96 pass | +7114 (1128), 95.66 fail **flip** |
| streakly-compose-emulator | edit | 93.5 / 93.5 % | ok | 99.93 pass | +7114 (1128), 95.61 fail **flip** |
| streakly-compose-emulator | today | 94.7 / 94.7 % | ok | 99.78 pass | +1071 (599), 98.97 pass |
| streakly-compose-emulator | habit | 87.9 / 87.8 % | ok | 99.81 pass | +1130 (864), 99.44 pass |
| streakly-flutter-emulator | settings | 97.6 / 97.6 % | ok | 97.4 fail | +945 (0), 95.95 fail |
| streakly-flutter-emulator | new | 93.5 / 93.5 % | ok | 99.62 pass | +4893 (0), 96.69 fail **flip** |
| streakly-flutter-emulator | edit | 93.5 / 93.6 % | ok | 99.33 pass | +4880 (0), 96.4 fail **flip** |
| streakly-flutter-emulator | today | 94.7 / 94.8 % | ok | 99.08 pass | +1397 (0), 98.05 fail **flip** |
| streakly-flutter-emulator | habit | 87.9 / 87.9 % | ok | 99.17 pass | +1749 (0), 98.6 pass |
| driftnote-swiftui-hosted-light | notes | 93.7 / 93.9 % | ok | 99.9 pass | +516 (0), 99.59 pass |
| driftnote-swiftui-hosted-light | search | 94.3 / 94.2 % | ok | 99.79 pass | +927 (0), 99.2 pass |
| driftnote-swiftui-hosted-light | sync | 79.5 / 79.5 % | ok | 99.96 pass | +188 (0), 99.93 pass |
| driftnote-swiftui-hosted-light | settings | 95.3 / 95.3 % | ok | 99.98 pass | +0 (0), 99.98 pass |
| driftnote-swiftui-hosted-light | editor | 98.2 / 98.2 % | ok | 99.18 pass | +10 (0), 99.15 pass |
| driftnote-swiftui-hosted-light | history | 84 / 84 % | ok | 99.08 pass | +302 (0), 99.01 pass |
| driftnote-swiftui-hosted-light | trash | 98.1 / 98 % | ok | 99.44 pass | +222 (0), 99.03 pass |
| driftnote-compose-emulator | notes | 92.6 / 92.8 % | ok | 99.49 pass | +3167 (1208), 97.83 fail **flip** |
| driftnote-compose-emulator | search | 93.8 / 93.9 % | ok | 99.35 pass | +4659 (3166), 96.42 fail **flip** |
| driftnote-compose-emulator | sync | 81.3 / 81.4 % | ok | 99.6 pass | +2306 (1816), 99.1 pass |
| driftnote-compose-emulator | settings | 95.9 / 95.9 % | ok | 99.38 pass | +4044 (2869), 95.61 fail **flip** |
| driftnote-compose-emulator | editor | 98.1 / 98.4 % | ok | 99.74 pass | +348 (0), 99 pass |
| driftnote-compose-emulator | history | 84.4 / 84.7 % | ok | 99.51 pass | +5004 (3837), 98.24 fail **flip** |
| driftnote-compose-emulator | trash | 97.8 / 98 % | ok | 99.97 pass | +1144 (940), 97.96 fail **flip** |
| not a set (see above) | flutter-ios-light-settings | 97.2 / 97.2 % | ok | 99.87 pass | +6228 (5587), 91.74 fail **flip** |
| not a set (see above) | flutter-ios-dark-settings | 96.8 / 96.8 % | ok | 95.81 fail | +2235 (1950), 93.23 fail |
| not a set (see above) | swiftui-hosted-dark-settings-dark-flats | 96.8 / 96.8 % | ok | 95.51 fail | +2426 (1950), 92.73 fail |

**Result of the re-judge.** Of the 39 committed screens, Fix B would flip **15 from pass to fail**, and none from fail
to pass:

- the SwiftUI light Settings (the defect above);
- 6 of the 10 Streakly Compose screens (A22 and emulator Settings, New and Edit);
- 3 Flutter emulator screens (New, Edit, Today);
- 5 of 7 Driftnote Compose screens.

The Flutter iOS light Settings goes from 99.87 pass to 91.74 fail.

What the added pixels are (column "in row runs of 20+ px": swapped pixels that form a horizontal run at least 20 px
long, that is a moved surface edge):

- **SwiftUI light Settings:** 5,558 of 6,735 are in long runs. That is the card-edge defect.
- **Streakly Compose:** 1,128–2,544 of 1,826–7,279 are in long runs. On New and Edit most added pixels are short runs:
  the 2.625x rasteriser's edges of glyphs and fields.
- **Flutter emulator:** none are in long runs. These are glyph-stem pixel flips between two flats (`#F0F0F3` and
  `#E0E1E6`), the anti-aliasing residual of `aa-tolerance.md` and not a surface. So Fix B does more than count moved
  surfaces: it also bypasses pixelmatch's anti-aliasing excuse for glyph pixels that happen to land on a flat colour.
- **Driftnote Compose:** 940–3,837 per screen are in long runs: 1 px surface placements at 2.625x.

**Correction (17 Dec):** an earlier version of this table had 16 flips and up to 14,672 added pixels on a screen. That
version counted two *close* flats (`#F8FAFC` and `#FFFFFF`, 7/5/3 levels apart) as a swap when a pixel moved by 1 level
across the border of their tolerance boxes. The option now also needs the two pixels to differ by more than the
tolerance. Driftnote SwiftUI Notes went from +14,672 to +516 and no longer flips.

**Fix B is consistent but not adoptable as it stands.** It would demote `expo-to-swiftui` and most Compose sets at once,
its selftest fixture would fail, and it reaches glyph pixels as well as surfaces. It stays a research option, off by
default (`RWA_SELFTEST_FLAT_SWAPS=1 rwa selftest`; `node scripts/trust/flat-swap-rejudge.mjs`). Counting only long runs
of swapped pixels would target the surface case. It needs a new, calibrated run length, which makes it an RFC, not this
note.

Fix A is clean: it fires on the five mis-configured hosted-dark screens and on nothing else. Its spec must skip
`flats: 'auto'` (the colours come from the captures) and an empty list (no flat colour is excluded).

### Adoption rule

- **Fix A** is adopted (17 Dec): `flatsMismatch` in `src/modes/app/comparators/pixel.ts`, a config error in `judge`. The
  hosted-dark SwiftUI set was first re-run with its dark config (run 49987302292, 5 of 5), so no committed set fails it; the
  wrong-flats run 49833826615 is kept as `displayOnly`. It also fires when flats are declared but no colour covers 10 % of
  either capture. `rwa matrix` warns when a variant's appearance differs from the config's.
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
