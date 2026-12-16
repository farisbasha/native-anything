# Fifth sample: pre-registration (run once)

Written 16 December 2026, **before the port exists and before any native (Android) capture**. The web original was built and loaded in Chrome only to check the two requirements below (width and first viewport) and to choose the states; nothing was ported.

Why a fifth sample: after the fourth sample failed, the checker changed three times (the web driver marks screen-reader-only text `visuallyHidden`; text frames are measured line boxes on both sides, `capabilities.textBox: 'lines'`; the in-app tree source measures lines through a gate-only `Text` wrapper). Samples 3 and 4 are therefore not independent tests. This one is. **Checker state frozen for this run: rewrite-anything commit `a0001268e74bdc2b428ce69ee6050ec2440dbfad` (main after PR #218).** No comparator, adapter, driver, in-app tree source or tolerance change is allowed between this file and the verdict.

## Sample

- [training-gear/gymlog-react](https://github.com/training-gear/gymlog-react) pinned at `b729f3364bbb9dd747f444395d0470811fa3ecca`, MIT (licence file checked, copyright 2026 training-gear). Vite, React 19, react-router 8 (`BrowserRouter`, routes `/`, `/workouts`, `/workouts/:id`, `/records`, `/lessons`, `/lessons/:slug`, `*`), plain CSS, runtime dependencies react, react-dom, react-router only. A workout log written to teach React.
- Built with `npm ci && npx vite build --mode mock` on the Linux box (never on the owner's Mac). Mock mode is the app's own no-backend mode (in-memory data, a yellow "Mock mode: data is fake and resets on reload" banner that is part of the page); the default mode needs a Spring backend.
- Found by a search of small MIT React apps with a real router and no backend; chosen before any comparator result on it. Candidates looked at and not used: pomotimer (two of four routes are stub headings), timer-and-stopwatch (two real routes), HesapKitap (8 routes, too large), math-magician (needs a live API).
- Requirements checked on the web side only (headless Chromium 1254, 384 x 762 dp, the phone's Roboto): **width**: the document is exactly 384 dp wide in all five states, nothing overflows; **content in the first viewport**: every state shows a heading, navigation and body text in the first 762 dp. Below the first viewport (not measured): the rest of the lessons list, the lower half of the workout detail form, the pager.

## States (first viewport only)

| State | Route | Reached by |
|---|---|---|
| home | `/` | page load |
| workouts | `/workouts` | page load of that route |
| workout-detail | `/workouts/1` | page load of that route |
| records | `/records` | page load of that route |
| lessons | `/lessons` | page load of that route |

Every state starts from a fresh load (web: `start` path; Android: an Expo Router deep link `exp://.../--/<path>`). Five of the seven routes; `/lessons/:slug` (ten interactive demos) and the 404 page are out of scope and listed as such.

## Method (same as the other samples)

- Web: `rwa web capture`, headless Chromium, mobile emulation 384 x 762 dp at 2.8125x, frozen clock (2026-03-02T09:00Z), seeded `Math.random`, animations off, the phone's Roboto, light mode. Web twice.
- Native: Expo SDK 58 + Expo Router in Expo Go on the Samsung SM-A226B (1080 x 2408, 450 dpi, Android 13, light mode, font scale 1.0), the in-app tree source (`RWA_TREE=1`, text line boxes) with the `adb` screenshot. Android twice. First viewport only. Android through `android-proof.yml` was not possible: that workflow builds an APK from a config; this check runs a Metro development bundle in Expo Go with the in-app tree source (documented in docs/rn-tree.md), which it has no path for. A short A22 slot is booked in `coord/MAC_LOAD.md`.
- Data: the mock API's data, with dates computed from the frozen clock, written as constants in the port (`src/data.ts`); the port has no network and no timers.
- Check: `rwa web compare` with default tolerances (position 8 dp by edge, text size 15 %, control size 10 %, +4 dp slack, colour dE 14), `--noise` for web twice and Android twice.

## Criteria (fixed now) and rules

GO only if ALL hold, in **one run**:

1. All five states PASS at the default tolerances, coverage >= 95 % per state, no waivers.
2. Web twice and Android twice: 0 unmatched items, tolerances not widened.
3. 0 findings of any kind on the faithful port beyond the info notes.

Rules:
- **Run once.** The port is written from the web capture (tree and screenshot) and sanity-checked on the web side only. The first Android capture of the finished port is THE run and its result is the verdict. A failure is not retried with port fixes for the verdict (fixes after the run are reported separately as "after the run").
- **No comparator, adapter, driver, in-app tree source or tolerance change** after the commit of this file. A checker fault found in the run is reported with the evidence, not fixed in this run.
- Content a tree cannot observe is listed as unmeasured, not waived. The `✕` glyph of the exercise buttons is drawn with two bars in the port (a Text would be a second text next to the button's own name), the `<select>` boxes are read-only text boxes.
- Not measured: iOS, Mobile Safari, scrolling, dark mode, behaviour (adding, deleting, toggling, paging, kg/lb), the router beyond the five deep links, animation.
- Mutation table (reported, not a GO condition beyond "caught"): ten defects built into the port and captured on the phone only if the faithful run passes.
