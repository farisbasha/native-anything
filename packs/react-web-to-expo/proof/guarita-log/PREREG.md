# Sixth sample: pre-registration (run once)

Written 17 December 2026, **before the port exists and before any native (Android) capture**. The web original was built and loaded in
headless Chrome only to check the requirements below and to choose the states; nothing was ported, and the port is not dry-run.

Why a sixth sample: the checker changed after the fifth sample was registered (PR #247 inline text runs and control ownership, PR #256 oklch
colours) and the fifth port was written before the pack had its text-structure, stacking and form rules. This sample is the first test of
the new pack and the new checker together, on an app nobody has looked at.

**Checker and workflow state frozen for this run: rewrite-anything commit `74e763b3d0f4877c367557a5f35b845080d8790c` (main after PR #265).** No comparator,
adapter, driver, in-app tree source, tolerance, workflow or emulator setting change is allowed between this file and the verdict. The pack
used by the porting agent is the one at the same commit.

## Sample

- [joaoaquino-dev/guarita-log](https://github.com/joaoaquino-dev/guarita-log) pinned at `95ae2cdb36581f5d9dec592198331c8f79436f62`, MIT
  (licence file checked, copyright 2026 Joao Aquino). Vite, React 19, TypeScript, Tailwind CSS 4, react-router-dom 7, no backend
  (localStorage only), 264 lines of source. A security guard's shift-handover log (text in Portuguese).
- Routes: `/` (home), `/new-shift` (name input, seven equipment checkboxes, observations textarea, two buttons), `/history` (list, empty
  here). Three routes: the whole app.
- Found by a search of small MIT React apps with a router and no backend. Rejected before any comparator result: gaq-tools (artwork, needs
  network), simenzzz/portfolio (two routes), recall-flashcards (no router), edward-levy-law (analytics, markdown).
- Built on the runner with `npm install --ignore-scripts && npx vite build` (the repository's lock file is out of sync with npm 10, so
  `npm ci` stops; install without lifecycle scripts, third-party code builds on the runner only).
- Requirements checked on the web side only (headless Chrome, 384 x 762 dp): **width**: the document is exactly 384 dp wide in all three
  states and nothing overflows; **content in the first viewport**: all three states show their heading and body text, and the new-shift
  state shows the whole form down to both buttons (y 574 to 622 of 762 dp).
- Font note: Chrome on Linux resolves `system-ui` and `ui-sans-serif` (Tailwind's default stack) through fontconfig's generic sans
  pattern, not through an alias of the CSS name; the pre-check showed it measuring 178 px where Android's Roboto measures 165 px. The
  hosted workflow therefore prepends Roboto to sans, sans-serif and system-ui (PR #264). A Gradle plugin download failed once on a
  runner, so the build step retries (PR #265). Both are environment fixes, no comparator, driver or tolerance change.
- Colour note: the app is Tailwind 4, which writes colours in oklch(); the web driver could not read those before PR #256 (backgrounds came
  out white). That is a checker fault found by this pre-check, fixed in #256, and is the reason for the frozen commit above.

## States (first viewport only)

| State | Route | Reached by |
|---|---|---|
| home | `/` | page load |
| new-shift | `/new-shift` | page load of that route |
| history | `/history` | page load of that route (empty storage) |

Every state starts from a fresh load (web: `start` path; Android: an Expo Router deep link). Out of scope and listed as such: the filled
history list (needs a submitted shift), the form's validation messages and every behaviour (typing, ticking, submitting, navigating by tap).

## Method

- Web: `rwa web capture`, headless Chrome, mobile emulation 384 x 762 dp at 2.8125x, frozen clock, seeded `Math.random`, animations off,
  Roboto (set on the runner), twice.
- Native: the Expo port as a debug build on the hosted emulator (`.github/workflows/expo-dev-proof.yml`, API 34 google_apis x86_64,
  profile pixel_2, 1080 x 2408 at 450 dpi = 384 dp, light mode, font scale 1.0), Metro dev bundle, the in-app tree source (text line
  boxes), twice. No physical phone. Emulator captures are labelled as emulator captures.
- Check: `rwa web compare` with default tolerances (position 8 dp by edge, text size 15 %, control size 10 %, +4 dp slack, colour dE 14),
  `--noise` for web twice and native twice. The workflow runs exactly this and prints the verdict per state.
- Porting: one agent, following ONLY the pack `packs/react-web-to-expo` (SKILL.md, its rule tables, mappings, checklist). It logs every
  decision in `packs/react-web-to-expo/examples/guarita-log-expo/MAPPING.md`. It reads the web original's tree and screenshot, never a native
  capture of this port. The fidelity checklist is run on the web side only before the run.

## Criteria (fixed now) and rules

GO only if ALL hold, in **one run**:

1. All three states PASS at the default tolerances, coverage >= 95 % per state, no waivers.
2. Web twice and native twice: 0 unmatched items, tolerances not widened.
3. 0 findings of any kind on the faithful port beyond the info notes.

Rules:
- **Run once.** The first run of the workflow on the finished port is THE run; its result is the verdict. A failure is not retried with port
  fixes for the verdict (fixes after the run are reported separately as "after the run"). A run that does not reach the comparison
  (build or emulator infrastructure failure) is not a verdict and is repeated unchanged; the cause is reported.
- **No comparator, adapter, driver, in-app tree source, tolerance, workflow or emulator change** after the commit of this file. A checker
  fault found in the run is reported with the evidence, not fixed in this run.
- Content a tree cannot observe is listed as unmeasured, not waived: the native checkbox glyph (the port draws a box with a View; the web
  draws a native checkbox), the caret and resize handle of the form fields.
- Not measured: iOS, Mobile Safari, scrolling, dark mode, behaviour, the router beyond the three deep links, animation.
