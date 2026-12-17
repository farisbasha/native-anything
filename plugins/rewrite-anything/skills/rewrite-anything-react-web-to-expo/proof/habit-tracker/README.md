# Third sample: habit-tracker (the untouched test)

Written 16 December 2026. Pre-registration: [PREREG.md](PREREG.md), committed before the first Android capture. The comparator, the web driver, the Android adapter and the tolerances are exactly
those of PR #140 (role capability model) and were **not changed during this run**. Only the port, the example's capture script and the flows were edited.

**Verdict: NO-GO.** C1 fails: 3 of 5 states pass, 2 fail (new-habit, rewards). The web-to-Expo showcase stays out of the launch set (see [docs/web-to-expo.md](../../../../docs/web-to-expo.md)). What failed, and why, is below; none of it is a `role` finding.

## What was measured

- Original: [thetanishquejain/habit-tracker](https://github.com/thetanishquejain/habit-tracker) at `a14bde8b440164a625af5e3c056e6f6e298fce9b` (MIT, copyright 2026 Tanishque Jain, licence file checked).
  Vite 7, React 19, react-router-dom 7 (`/`, `/stats`, `/rewards`, `/habit/:id`), Tailwind 3, recharts, mock data in `localStorage`. Built on the Linux box (`npm ci && npm run build`), captured by `rwa web capture` in
  headless Chromium 1254, mobile emulation 384 x 762 dp at 2.8125x, frozen clock (2026-03-02T09:00Z, UTC), seeded random, animations off, Chrome pointed at the phone's Roboto.
- Port: [habit-tracker-expo](../../examples/habit-tracker-expo), Expo SDK 58 + Expo Router, in Expo Go 58.0.7 (development bundle, Metro on the Linux box) on the Samsung SM-A226B (1080 x 2408, 450 dpi, Android 13, light mode,
  font scale 1.0, timezone Asia/Kolkata). The app's logic (utils, services, contexts) is copied from the original; the UI is new. Stand-ins and gaps: [MAPPING.md](../../examples/habit-tracker-expo/MAPPING.md).
- Data: the demo data the web generates under the capture determinism, dumped once (identical across two dumps) and loaded by the port, so both sides show the same 8 habits and 401 check-ins.
- Five states, first viewport only: dashboard, new-habit (dialog), stats, rewards, habit-detail. The web reaches stats and rewards by URL, the phone by tapping the nav link (the flow files differ in that only).
- Check: `rwa web compare`, default tolerances (position 8 dp by edge, text size 15 %, control size 10 %, +4 dp, colour dE 14), screenshots for ink and colours.

## Result (faithful port against original, final build)

| State | Verdict | Matched | Worst position | Worst text size | Worst colour | Findings | Notes |
|---|---|---|---|---|---|---|---|
| dashboard | PASS | 30 of 30 | 3.4 dp | 3 % | 1 | none | role precision note (4 pairs) |
| habit-detail | PASS | 48 of 48 | 3.6 dp | 8 % | 4 | none | note (5 pairs) |
| stats | PASS | 19 of 19 | 2.2 dp | 3 % | 0 | none | note (4 pairs) |
| new-habit | **FAIL** | 42 of 42 | 3.4 dp | (1800 %, see below) | 1 | 1 `size` | note (4 pairs) |
| rewards | **FAIL** | 22 of 25 (88 %) | 1.7 dp | 4 % | 32 | 3 missing, 2 extra, 2 `text`, 2 `color` | note (4 pairs) |

No state has a `role` finding; every state carries the info note "role precision limited by platform" (links against Android).
Raw output: [compare.txt](compare.txt), [faithful-report.json](faithful-report.json) (`rwa.structural-report.v0`, with `notes`), element trees in [captures](../../../../examples/expo-trust/habit-tracker/captures); screenshots are not committed.

### The two failures

| Finding | State | Cause | Fixable in the port? |
|---|---|---|---|
| `size` of "15 minutes of Spanish practice..." (307 x 20 dp against 302 x 1 dp) | new-habit | That text is in the page behind the dialog. The ink is measured from the screenshot, where the dialog is drawn on top: the web's frame shows a 1 px line (most likely an edge of a dialog field), the phone's shows nothing (the whole page is about 1 dp lower on Android from pixel rounding). Not verified further | No, short of fitting the port to a pixel; the comparator does not skip content hidden behind a dialog |
| `text`, `color`, 2 `missing`, 2 `extra`: "Best streak: **11 days**" and "10 more days of streak to reach **Gold**" | rewards | The web has a parent text and a separate child text (`<strong>`); a React Native `Text` with a nested `Text` is one node | No (same limit as the bold run in the Next.js port) |
| Tier line "Bronze · 0d Silver · 7d Gold · 21d Platinum · 50d" is two runs in the port, one in the web | rewards | The web's four texts are 16 dp apart and the run-merging rule joins texts up to one line height (16) apart; the port's gap is probably a rounding fraction over 16 (not measured to that precision) | Not without fitting the port to a rounding error (same as the Next.js footer) |

## Noise (C3)

- Web twice (`web-a`, `web-b`): 5 of 5 states identical, 0 difference, 0 unmatched.
- Android twice (`and-a`, `and-b`, same build, two full launches): element trees identical in all 5 states, 0 unmatched; one text of `stats` ("By category", at the bottom edge) measured 29 % different
  in height between the two screenshots. `--noise` therefore **widens the text-size tolerance from 15 % to 58 %** (all other tolerances stay at the default); with it the verdicts do not change (3 pass, 2 fail).
  C3 ("tolerances not widened") is therefore not met.

## Seeded defects (C2)

Eight defects, one at a time, built into the port (`EXPO_PUBLIC_RWA_DEFECT`, `src/rwa-defects.ts`) and captured on the phone (dashboard). A defect counts as caught when the run has a finding of the
expected kind that the faithful build does not have, naming the element.

| Defect | Result | New finding kinds |
|---|---|---|
| missing text (the habit count line) | caught | missing, extra, position |
| changed text ("+ Add habit") | caught | text |
| a nav link turned into static text (an actionable becomes text) | caught | missing, extra |
| missing control (Rewards link removed) | caught | missing, position |
| block shifted 40 dp | caught | missing, position |
| title larger | caught | size, position |
| wrong control background | caught | background |
| a nav link exposed as a button | **not caught, by design** | none (platform limit: uiautomator has no link role) |

7 of 7 planted defects caught; the eighth is the documented limit and is expected to pass unnoticed. Reports: [mutations](mutations).

## Reproducibility (C5)

Not run as a second full independent campaign: the second Android capture (and-b) reproduces the first exactly at tree level (see noise), and the web is identical. A different day or device was not tried.

## What the run says about the comparator change

- The role capability model did what it was built for on a new app with four real navigation links: no `role` finding anywhere, links and buttons compared as one actionable family, the limit recorded as a note.
- The remaining failures are not role problems. They are known limits of the structure the Android tree can express (nested inline spans are one node; text hidden under a dialog is measured from pixels;
  merge distances at exactly one line height) and one port-side class the previous samples also met.
- Five rounds of port fixes (below) took the port from 0 of 5 to 3 of 5 passing. Fixes were port-side only; each is in [MAPPING.md](../../examples/habit-tracker-expo/MAPPING.md).

## How the port reached this (iterations)

| Round | What changed | Result |
|---|---|---|
| 1 | First port, one launch per state (the stats and rewards states of this round only captured the dashboard: the Android flow could not start at a URL, so they are not valid) | Dashboard, new-habit, habit-detail: badges did not merge (padding on a View, not the Text), selects exposed their value, "1/3 this week" and the logo differed in frame, emoji font differs in the logo |
| 2 | Android flows tap the nav links; badge, week progress, calendar buttons, select, chips (ring as box-shadow), logo image, icons made accessible, compressed dump | Images missing from the dump, one text off by 6 dp, card height |
| 3 | Images `accessible`, week-progress row 24 dp, coin text, notice as one Text, textarea gap | Extra logo image in every state |
| 4 | Logo hidden from the tree, labels as blocks | dashboard, habit-detail, stats pass |
| 5 | Tailwind shadows as `boxShadow` (the dialog's elevation shadow changed a covered text's colour by dE 75) | Final: 3 of 5 pass |

## Limits

- One sample, one phone, one font setting, Expo Go development bundle. First viewport only; no scrolling, dark mode, animation, or behaviour (check-in, create, delete, export).
- recharts content, the coupon store, journal and edit/delete dialogs are unmeasured (not ported or drawn as frames); see MAPPING.md.
- iOS, Mobile Safari, WebKit not measured. The emoji font differs between Chrome (Noto) and the phone; the logo and icons are images for that reason.
- Not an independent test of the port-fixing process: the port was fixed after seeing findings (as in the other samples); the independence this run provides is for the comparator, which did not change.

## Re-run with the in-app tree source (16 Dec 2026, report only, not an independent test)

The same port and the same web captures judged with the in-app tree (`rwa-rn-tree`, docs/rn-tree.md) instead of `uiautomator`. Three full captures on the phone (A22, Expo Go 58, dev bundle): [rn-tree](../../../../examples/expo-trust/habit-tracker/rn-tree) (`rn-a`, `rn-b`, `rn-c`; trees only), judge output [compare-rn-a.txt](../../../../examples/expo-trust/habit-tracker/rn-tree/compare-rn-a.txt). Web recaptured on the Linux box with the phone's Roboto and NotoColorEmoji (emoji font added: the first web recapture had none and drew the logo as an empty box).

- **Noise.** The three in-app trees are identical in all 5 states (same items, frames equal to 0.1 dp). The 29 % screenshot-ink difference of the third sample came from the `uiautomator` path (ink measured on the screenshot of a heading at the bottom edge); in-app frames are the layout frames and the ink is not measured for them, so that noise does not exist with this source. The noise runs (web twice, `rn-a,rn-b`, `rn-a,rn-c`, `rn-b,rn-c`) leave the tolerances at the floor and the verdicts unchanged.
- **Judge, faithful port, in-app tree against web.** 5 of 5 states still fail, for these reasons: (1) rewards: "11 days" and "Gold" are bold in the original and regular in the port (`span` findings) and their colours differ: a **real port defect that `uiautomator` could not see**. Fixed in the port (nested `<Text>`), recaptured: rewards then has 0 span or colour findings. (2) An unnamed logo image with exactly its link's frame was listed as `extra` (adapter now drops it, test added). (3) The logo link is an emoji: the control background is sampled from the emoji's own pixels on the web side (dE 70): a limit of the colour sampling, not changed. (4) `Newest first`, `Health`, `Every day`, `Check in with family members`, `Last 30 days` are native-select texts that the web tree does not list: a web-driver limit, not changed. (5) new-habit: the dialog case of the third sample (text behind the dialog) remains.
- So: the source works and finds what it was built for (nested spans, declared colours); it does **not** turn this sample into a pass. The comparator and the web driver were not touched for this re-run; the adapter change in (2) is listed under the PR.
