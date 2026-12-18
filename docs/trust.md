# How the judge is tested

rewrite-anything decides PASS or FAIL with a script, never with a model. That is only worth something if the
script can be trusted, so the judge is tested like any other instrument: with defects we planted on purpose and
with the original compared against itself. Everything below is reproducible from this repo.

Three questions, three tests:

| Question | Test | Status |
|---|---|---|
| Does it pass a good port? | the 5 recorded Streakly pairs, re-judged on every CI run | 5 of 5 pass, numbers identical to the live run |
| Does it catch a bad port? | `rwa selftest`: planted defects on recorded captures | numbers below |
| Is the original stable enough to judge at all? | `rwa prove --noise-floor`: the original compared with itself | measured on a hosted macOS runner, see below |

## The self-test (`rwa selftest`)

The fixture is a folder of **recorded captures** from the real Streakly proof (iPhone 16 simulator, iOS 26.4,
light mode): the final original and native screenshot of each of the 5 screens, both element hierarchies, and
six earlier, genuinely defective runs. No simulator is needed to run it
([`examples/streakly-swiftui/trust`](../examples/streakly-swiftui/trust)).

`rwa selftest` takes each native capture, plants one defect at a time (pixels and element tree together when a
real defect would change both), and judges the result with the **production comparators and the production
`judge`**, with element frames always checked. The catalogue
([`src/modes/app/selftest/mutations.ts`](../src/modes/app/selftest/mutations.ts)) has 27 defect types in six
families: layout (shifts, safe-area insets, padding, size), colour (text colour, opacity, background), content
(font weight, truncation, different text), shape (corner radius, border), structure (hidden icon, dropped, swapped
and extra rows) and accessibility (missing, wrong or stray labels), plus 4 benign probes the judge must not fail.

Rules that keep the card honest:

- **Caught** means the verdict left `pass`. The check that fired (ink, cluster, surface, frames) is recorded.
- **Magnitudes are fixed in code** and are never raised to make the judge catch more. A 1 pt shift is below the
  2 pt frame tolerance by design and is reported as it is.
- Targets are picked by a deterministic rule (the middle element of a kind). An edit that changes no visible pixel
  and no tree entry is a no-op and is left out of the rate, not counted as a miss.
- A mutation that did not apply to a screen (no card, no icon) is listed as not applicable.
- Real earlier defects are re-judged too. They are a regression check, not independent evidence: the judge
  produced their recorded verdicts in the first place.
- The result is deterministic and committed (`docs/trust/selftest.json`, `selftest.md`, `trust-card.svg`). CI
  re-runs it, fails when the committed file is stale or the catch rate falls below a floor, and fails when a
  recorded pair no longer reproduces its recorded verdict.

```sh
rwa selftest                                   # table in the terminal
rwa selftest --out docs/trust --docs README.md,docs/trust.md   # rewrite the committed result and the numbers in the docs
rwa selftest --compare docs/trust/selftest.json --min-catch 70 --docs README.md,docs/trust.md   # what CI runs
```

## Current catch rate

<!-- trust:summary:start -->
**87 of 123 planted defects caught (70.7%)** across 27 defect types (17 types caught on every screen they apply to).

False alarms: 4 of 15 benign probes (`benign-dither`) and 0 of 5 clean pairs.

Earlier real defects of the Streakly port flagged: 6 of 6.

**Noise floor: measured** on macos-26, iOS 26.5, Xcode 26.6, RWA CI iPhone 16, light mode (GitHub Actions run 49715778179 (ios-proof.yml, workflow_dispatch on chore/rename-rewrite-anything)): each original state captured 3 times (5 screens), worst run-to-run ink match 100%, largest diff cluster 0 px², worst frame delta 0 pt.

Missed or partly missed: `shift-y-1pt`, `narrower-4pt`, `font-size-115`, `text-colour-subtle`, `surface-colour-subtle`, `font-weight-bold`, `text-truncated-visual`, `text-mirrored`, `border-removed`, `stray-element`.
<!-- trust:summary:end -->

Since #514 the gating number above keeps the placeholder elements of empty iOS text fields in the fixture (#511), as a proof
sees them: the planted mutations pick their targets from the element lists, so the set grew from 115 to 123 trials and some
targets moved. Reported only, not gating: the earlier set without them (`RWA_SELFTEST_PLACEHOLDERS=0`) catches **84 of 115**
(73 %), false alarms unchanged ([selftest-no-placeholders.md](trust/selftest-no-placeholders.md)). The 70 % minimum is
unchanged.

![Trust card](trust/trust-card.svg)

<!-- trust:table:start -->
| Defect type | Planted | Caught | Result |
|---|---|---:|---|
| Text 3 pt too far right | 3 pt (9 px) | 5/5 | caught |
| Text 3 pt too low | 3 pt (9 px) | 5/5 | caught |
| Text 1 pt too low | 1 pt (3 px) | 2/5 | partial |
| Wrong top safe-area inset (content 4 pt too low) | 4 pt (12 px) for everything under the status bar | 5/5 | caught |
| Wrong bottom inset (bottom-anchored content 8 pt too high) | 8 pt (24 px) for the lowest 120 pt | 3/3 | caught |
| Extra 4 pt padding pushes everything below down | 4 pt (12 px) | 5/5 | caught |
| Card or field 4 pt too narrow | 4 pt (12 px) off the right edge | 3/4 | partial |
| Text 15 % too large | scale 1.15, anchored top-left | 3/5 | partial |
| Text colour wrong (red added) | +120 on the red channel of ink pixels | 5/5 | caught |
| Text colour slightly off (+14 blue) | +14 on the blue channel of ink pixels (about #000 to #00000E) | 0/5 | missed |
| Element at 50 % opacity | ink pixels blended 50 % toward the background | 5/5 | caught |
| Whole background the wrong surface colour | every background pixel 15 levels darker (about #FFFFFF to #F0F0F3) | 5/5 | caught |
| Whole background a few levels off | every background pixel 5 levels darker (about #FFFFFF to #FAFAFA) | 0/5 | missed |
| Font weight too heavy | strokes thickened by 1 px (0.33 pt) each side | 0/5 | missed |
| Text visually truncated, label unchanged | right 45 % of the glyphs erased; accessibility label untouched | 2/5 | partial |
| Text truncated with an ellipsis (label changes too) | right 45 % erased, label cut to 55 % plus an ellipsis | 5/5 | caught |
| Different text of the same size (glyphs mirrored) | one text box flipped left to right | 2/5 | partial |
| Icon missing | one icon or emoji removed (pixels and tree) | 4/4 | caught |
| A row is missing (no re-flow) | one card or field removed, space left empty | 4/4 | caught |
| A row is missing and the list re-flows | one card or field removed, everything below moves up | 4/4 | caught |
| Two rows in the wrong order | first two equal-size rows swapped | 4/4 | caught |
| One list item too many (off by one) | last row duplicated underneath | 3/3 | caught |
| Corner radius 8 pt larger | one card or field: measured corner radius + 8 pt (24 px) | 3/3 | caught |
| Hairline border missing | outer 1 pt (3 px) ring of one card or field painted as background | 0/4 | missed |
| Accessibility label missing (pixels identical) | one labelled element removed from the tree only | 5/5 | caught |
| Accessibility label wrong (pixels identical) | one label changed in the tree only | 5/5 | caught |
| Stray extra element in the tree (pixels identical) | one extra labelled element in the native tree only | 0/5 | missed |
<!-- trust:table:end -->

Full table with the check that fired and the screens missed: [docs/trust/selftest.md](trust/selftest.md).

### What the misses mean, and what was done

| Miss | Why | Action |
|---|---|---|
| Whole background in the wrong shade (15 levels) used to pass 5 of 5 | flat colours are left out of the ink score and 15 levels sits under pixelmatch's threshold | **Fixed**: a flat-surface check (`surfaceClusterPx`) fails a surface that differs by more than 6 levels. All 32 recorded run verdicts unchanged; catch rate 63.5% to 71.3% |
| Background 5 levels off, text colour +14 blue (mostly) | below the flat tolerance and pixelmatch threshold | By design: invisible differences. Not changed |
| Heavier font weight, hairline border, thin strokes | the ink score is global (1.5% headroom of the whole screen) and the 3x3 erosion drops 1 to 2 px slivers | Proposed: a per-element check against the port's own accepted baseline (a ratchet). An absolute per-element threshold was prototyped and rejected: a passing Streakly element (`Next month`) scores 46.5% locally, so no absolute line separates it from a real defect |
| Card or field 4 pt narrower (Settings) | the text-box rule excuses any narrower native box with the same origin and height; the hierarchy cannot tell a card from text | Proposed: profile-level list of container labels the rule does not apply to |
| Stray extra element in the native tree | by design: SwiftUI trees have more nodes (Streakly Settings: 20 vs 14) | Proposed: report the extra count per screen and an optional per-screen limit |
| Text 1 pt too low (2 of 5 caught) | inside the 2 pt frame tolerance by design; only caught when the ink score dips | Not changed |
| Visually truncated or mirrored text on small labels | the defect costs under 1.5% of the screen's ink | Same ratchet proposal |

### False alarms

- **`benign-dither`**: noise of at most 2 levels on every pixel makes the judge fail 4 of 5 screens (Settings drops
  from 98.94% to 85.96% ink). The clean recorded pairs pass, but on Settings about 10,000 pixels (a few times
  the 835 counted ones) sit just under pixelmatch's colour threshold and tip over with +-1 level of noise, so a port is fragile to tiny rendering differences between machines or OS builds.
  This is the most important finding after the surface check. It is why the noise floor must be measured live, and
  a pass margin (ink at a slightly looser colour threshold) is proposed so a fragile PASS is visible.
- **`benign-subpixel`** (everything 1 px = 0.33 pt to the right) fails every screen. It is reported as a
  sensitivity probe and is counted in neither rate: the project itself treats 1/3 pt as a defect (the two
  calibrated offsets in [`MAPPING.md`](../examples/streakly-swiftui/MAPPING.md)), so whether it is a false alarm is
  a judgement call. It was drafted as a benign probe and moved after the first run; that is disclosed here.

Committed captures reproduce their recorded numbers offline, and CI checks it: [docs/trust/reproducing-captures.md](trust/reproducing-captures.md).

Anti-aliasing: a 1 px edge tolerance for the pixel comparator was implemented and measured (it loses planted defects the judge catches today), so it is not adopted: [docs/trust/aa-tolerance.md](trust/aa-tolerance.md).

Light and dark: the same 1-2 px card shift on Streakly Settings counts in dark mode and not in light (the light card edge sits under pixelmatch's threshold), and the hosted dark SwiftUI proof was judged with the light flats (Settings re-judged with its dark flats: 95.51, fail). Measured, with a stricter option that is not adopted yet: [docs/trust/ink-consistency.md](trust/ink-consistency.md).

## Noise floor

A threshold tighter than the original's own run-to-run variation would fail a perfect port at random. The noise
floor measures that variation: each original state is captured N times (default 3) and every pair is compared
with the judge's own pixel and frame comparators.

```sh
rwa prove --noise-floor --all           # captures the original 3 times per screen (simulator), compares, writes noise-floor.json
rwa prove --noise-floor --offline       # same, from recorded captures in <out>/noise/<mode>/<screen>/<nn>/
rwa report convert board.json --noise <out>/noise/light/noise-floor.json   # fills noiseFloor in the v0 report
```

Per-mode thresholds are derived with fixed rules: the defaults are **never tightened**, only loosened as far as
the floor requires (ink: floor minus a 0.25 margin; cluster: worst noise cluster x 1.5; frames: the worst offset
rounded up to whole points). An original that scores under 95% ink against itself is **unstable**: the defaults
stay, the screen is listed, and it needs a mask. `rwa prove` applies a measured floor automatically and prints
every threshold that moved.

**Status: measured live, light mode** on a GitHub-hosted runner (`macos-26`, iOS 26.5, Xcode 26.6, iPhone 16,
workflow run 49715778179, summary committed in
[`examples/streakly-swiftui/trust/noise-floor-hosted.json`](../examples/streakly-swiftui/trust/noise-floor-hosted.json),
full reports in [`examples/streakly-swiftui/proof-hosted/light`](../examples/streakly-swiftui/proof-hosted/light)).
Each original state was captured 3 times (3 pairs per screen): every pair is **identical** (ink 100%, no diff
cluster, frame delta 0 pt) on all 5 screens, so no threshold moved. The Release build of the original is
deterministic at the pixel level on the simulator, so capture-to-capture noise is not what makes a pass fragile.

What the noise floor does **not** say: the same run reproduced 5 of 5 verdicts of the committed local proof
([reproduction.md](../examples/streakly-swiftui/proof-hosted/light/reproduction.md)), with ink numbers within 0.05
of the committed ones. **Today** has the smallest margin: ink 98.89% against the 98.5% limit. An earlier hosted run on
the same runtime (before the iOS driver and TextKit changes) had Today at `close`, its largest diff cluster 151 px²
against the 150 px² limit; the committed local pass (iOS 26.4) sits near that limit, so runtime-to-runtime rendering
differences near the cluster limit, not run-to-run noise, are the fragility to watch. No threshold was changed. Both
runs are single-runtime, so a pass on one runtime is not a claim about another.

## Waivers

`rwa waivers audit` lists everything the proof relies on and fails when something is unjustified: the judge's
10 built-in allowances (text-box rule, flat colours and tolerance, pixelmatch threshold, anti-aliasing, erosion,
system chrome, system labels, extra native elements, first viewport), what the config declares (flat colours,
masks, ignored labels, threshold overrides) and the project ledger (`waivers` in the config), which holds the two
**calibrated offsets** of the Streakly port. An offset entry must say where it lives (the audit checks the code is
still there) and carry evidence: the recorded runs before and after, which the audit re-reads from
`examples/streakly-swiftui/trust/runs/`. CI runs the audit on the Streakly proof.

## Source-level mutants (API and web packs)

The self-test above edits pictures. For API packs and web packs there is a second test that edits the port's **code**:
`rwa trust mutate <pack>` plants realistic porting mistakes (wrong status code, missing field, dropped header, wrong
spacing, missing label, ...) one at a time in a throw-away copy of the port, runs the pack's own proof on it and
records caught or missed, with the reason for every miss. Results per pack:
[docs/trust/source-mutants.md](trust/source-mutants.md); method and how to add a rule:
[trust-source-mutants.md](trust-source-mutants.md). iOS, Android and Flutter ports are not covered by it yet.

## Limits

- Image-space approximations of source-level mistakes, applied to recorded captures. A real SwiftUI padding error
  also re-flows text anti-aliasing. Source-level mutants (edit the Swift, rebuild, capture) need the simulator.
- One app, one device, light mode, first viewport. Five screens, so a defect type has at most 5 trials: a rate of
  60% is 3 of 5, not a statistic.
- The element tree is mutated together with the pixels; live accessibility-tree capture is not exercised.
- The catalogue is ours. A defect we did not think of is not in the table.
- Thresholds were calibrated on this same app (ink 98.5%, cluster 150 px², frames 2 pt), so "clean pairs pass" is
  not independent either.

## What still needs the simulator

1. The live noise-floor run in dark mode (light mode: done, see Noise floor).
2. Source-level mutants for the iOS proof: apply a few of the same defects to the Swift sources, rebuild and capture them (done for API and web packs: see above).
3. A second app, so the thresholds are not tested only on the app they were tuned on.
