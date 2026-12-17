# Seventh sample: pre-registration (run once)

Written 17 December 2026, **before the port exists and before any native (Android) capture**. The web original was built and loaded in headless
Chrome only to check the requirements below and to choose the states. Nothing was ported, and the port is not dry-run.

Why a seventh sample: the sixth (guarita-log) was the first GO, but it is one small application with three static first viewports. This one
has six routes, seeded data, two validated forms, dialogs, a filter that empties the list, a project created by a scripted flow, and two
scrolled states. The checker is also stricter than the one that passed the sixth sample (see "Judge").

## Judge

**The run is judged by rewrite-anything commit `9967f6322ad359b87d3979a198e24800e0f5b9dc`** (`judge_ref` of `expo-dev-proof.yml`). Before anything is built, the run checks
out the whole tree from that commit and takes only the port folder (`packs/react-web-to-expo/examples/taskify-expo`) and this folder from its
own ref (`scripts/expo-judge-pin.sh`). Main can move on meanwhile; nothing needs holding.

The run counts only if its `judge.json` shows: `judgeCommit` equal to the commit above, `walkerEqualsJudgeSnippet: true` (the port's in-app
tree source is the judge's, byte for byte), `workflowSameAsJudge: true`, and `flowSha256` equal to `2d22f26b9de82c6825f91f588e97de0ecf531db2679c3641b5c01586195f6d52` (the sha256 of
[`flow.json`](flow.json) as committed here).

What changed in the check since the sixth sample, with tests: a state missing from one side
fails; the in-app tree's origin is measured text to text; a select inside its label is named by the label; the declared look is compared
(`docs/web-to-expo.md`, Declared look); corners are compared as drawn (Tailwind's `rounded-full` against a port's 9999); a pressed toggle
(`aria-pressed`) is selected or checked in the port; screenshot colours under a blurring backdrop are not compared (declared colours still are);
scroll and blur actions; empty storage, the light colour scheme, UTC and the web driver's clock and seed for every state; a launch that does not
come up is tried once more and recorded (`launches`); a stale UI dump is never read; the text of an uncontrolled field is read from the screen;
the loaded web fonts are recorded. What these did on the earlier samples: `docs/trust/expo-defects.md` (48 seeded mistakes: 25 caught before,
44 after, none lost; both clean pairs 0 findings). 

Three of these compare **less** than before, so they can only help a port: corners as drawn, the pressed toggle (either of two native states is
accepted), and screenshot colours under a blurring backdrop. Corners and blur were changed because this sample's web pages have them
(`rounded-full`, two dialogs with `backdrop-blur-sm`: the blur alone moved sampled colours by up to dE 21); the pressed toggle was found on an
earlier port (habit-tracker), and this sample has it too (the colour buttons of the project form). Re-judging every recorded sample with and
without them changes no verdict.

## Sample

- [nadeeem1/project-roadmap](https://github.com/nadeeem1/project-roadmap) ("Taskify") pinned at `dbbb5ff5a6d2c542203d7357886fbead82221fb7`, MIT (licence file
  checked, copyright 2026 Nadeem Tarek). Vite, React 19, TypeScript, Tailwind CSS 4, react-router-dom 7, zustand (localStorage), lucide icons, date-fns.
  No backend. About 2,800 lines of components and pages.
- Routes, all six: `/`, `/projects`, `/projects/:id`, `/tasks`, `/analytics`, `/settings`.
- Found by 126 searches on the GitHub API (MIT or Apache-2.0, not archived, not a fork, under 8 MB): 761 repositories, 87 with React, Vite, a router and no
  backend, UI-kit or animation dependency, 9 with six or more routes, validation messages, local storage, at most one `fetch` and 1,500 to 9,000 lines.
  The 9 were ordered before any was opened: no native dialogs first, then no charts, then size. Taken: the first that meets every requirement.
- Rejected before any native capture or comparator result: `atefeh-sa93/daftar` (first in the order: right to left, Persian text, which the Android capture cannot
  type), `Faizan-khan144/northwind` (from an earlier, narrower search: its forms refuse bad input without saying anything), `ahmed-226/Active-Pluse` (`alert` and `confirm`).
- Requirements checked on the web side (headless Chrome, 384 x 762 dp, on the judge commit): all 14 states reachable; page exactly 384 dp wide (the status tabs of
  `/projects` scroll sideways inside their own row); two captures identical (14/14, 556 matched items, 0.0 dp); validation messages and dialogs are in the page.
- **External font, a departure from my own pre-check list**: the page loads Inter from Google Fonts. Every remaining candidate of this size that
  meets the other requirements either loads a web font or draws charts, and a web font is normal for a real application. Each web tree records
  the faces that loaded (`meta.fonts`); the run counts only if every web tree lists the faces of the pre-check: Inter 400, 500 and 600 everywhere, and
  700 in every state except `settings`, `reset-confirm`. Font family itself is not compared.

## States (14)

Every state starts from a fresh load with empty storage. The exact script is [`flow.json`](flow.json).

| State | Route | Reached by |
|---|---|---|
| dashboard | `/` | load |
| dashboard-scrolled | `/` | scroll to 540 dp |
| menu | `/` | tap "Open sidebar" |
| projects | `/projects` | load (4 seeded projects) |
| projects-no-match | `/projects` | type `zzz` in the search field: the empty state |
| project-form-invalid | `/projects` | open the form, submit it empty: the validation message |
| project-created | `/projects` | open the form, type a name, submit, wait 5 s for the toast to leave: the list with the new project |
| project-detail | `/projects/proj-1` | load |
| tasks | `/tasks` | load (10 seeded tasks) |
| tasks-scrolled | `/tasks` | scroll to 830 dp |
| task-form-invalid | `/tasks` | open the form, submit it empty |
| analytics | `/analytics` | load |
| settings | `/settings` | load |
| reset-confirm | `/settings` | tap "Reset": the confirm dialog |

On Android the script taps and types by accessible name, the same names as in the web tree. The two typed fields are found by
`Search projects...` and `Project Name *` (`fieldNames` in `ci.json`, added with the port).

Scroll offsets are chosen on the web side so that no item edge is within 9 dp of the bottom of the screen.

## Method

- Web: `rwa web capture`, headless Chrome, mobile emulation 384 x 762 dp at 2.8125x, frozen clock, seeded `Math.random`, animations off, light scheme, twice.
- Native: the Expo port as a debug build on the hosted emulator (`.github/workflows/expo-dev-proof.yml`, API 34 google_apis x86_64, profile pixel_2,
  1080 x 2408 at 450 dpi, light, UTC), Metro dev bundle, in-app tree source, twice. No physical phone.
- Check: `rwa web compare` with default tolerances (position 8 dp by edge, text size 15 %, control size 10 %, +4 dp slack, colour dE 14) and the declared
  look (limits in `src/modes/app/structural/look.ts`), `--flow`, `--noise` for web twice and native twice.
- Porting: one fresh agent that has not seen this lane. It gets the pack as it is at the judge commit, the original's source, this file, the flow and the web captures. It logs what it did, what it was
  unsure about and where the pack was silent in `PORT-LOG.md`, which is committed unedited. It never sees a native capture or a comparison of its port. It may run
  `tsc` and a bundle export, so that the port compiles.

## Criteria (fixed now) and rules

GO only if ALL hold, in **one run**:

1. All 14 states PASS at the default tolerances, coverage >= 95 % per state, no waivers.
2. Web twice and native twice: 0 unmatched items, tolerances not widened.
3. 0 findings of any kind beyond the info notes.

Rules:
- **Run once**, with `judge_ref` set to the judge commit, after the port is merged: dispatched on `main`, or, if the workflow file on `main` is no
  longer the judge's, on a branch that is the judge commit plus the merged port and this folder and nothing else. The first run that counts is the verdict,
  whatever it says. Fixes after it are reported separately.
- **A state the port cannot reach is a FAIL**: a missing control, a name that differs, a crash, a red screen, or a JavaScript error in
  `<state>.failed.log` belongs to the port.
- **Not a verdict, repeated unchanged and both runs published**, only when the artifacts show one of these: the run stopped before the comparison
  because of a download, the build service or the emulator (a port that does not compile is a FAIL); `judge.json` does not meet the conditions
  above; a web tree does not list the Inter faces named above; or a state failed with no answer from the app on both launches, no fatal or JavaScript error in its
  `failed.log`, and the splash screen or the launcher in its `failed.png`. Anything else is a verdict.
- No change to the judge commit after the merge of this file. A checker fault found in the run is reported with the evidence, not fixed for this run.

## What the porter does not see

The porter's brief names this file and `flow.json` only. What the lane knew before the run about where the pack is silent, and what the check
does not measure, is in [`docs/trust/expo-sample7-limits.md`](../../../../docs/trust/expo-sample7-limits.md), written at the same time and
kept out of the pack, so that it is not in the porter's reading.
