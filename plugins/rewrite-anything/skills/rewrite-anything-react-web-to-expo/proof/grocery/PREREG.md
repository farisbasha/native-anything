# Eighth sample: pre-registration (run once)

Written 17 December 2026, **before the port exists and before any native (Android) capture**. The web original was built and loaded in headless
Chrome only to check the requirements below and to choose the states. Nothing was ported, and the port is not dry-run.

Why an eighth sample: the seventh (Taskify) was NO-GO at 3 of 14. Two of its faults were the check's and are fixed (#411, judge change with every
recorded sample judged again), the web window of the hosted run was wrong (#411), and the pack now forbids numbers copied from captures and has
rules from the seventh sample's port faults (#420). This sample tests all of that on an application nobody here has ported or tuned on.

## Judge

**The run is judged by rewrite-anything commit `5975246efc9554cc7a2aec7e0223796b39eb1fe3`** (`judge_ref` of `expo-dev-proof.yml`), main after #411 and #420. Before anything is
built, the run checks out the whole tree from that commit and takes only the port folder (`packs/react-web-to-expo/examples/grocery-expo`) and this
folder from its own ref (`scripts/expo-judge-pin.sh`).

The run counts only if its `judge.json` shows: `judgeCommit` equal to the commit above, `walkerEqualsJudgeSnippet: true`, `workflowSameAsJudge: true`,
and `flowSha256` equal to `721a3c0a71ad83da68fbebf04295ace3439fe206a786902d160adc8846f59a2b` (the sha256 of [`flow.json`](flow.json) as committed here).

What changed in the check since the seventh sample's run, all before this sample was chosen except where said: text runs joined on the text frame
of both sides, adjacent text nodes read as drawn, colours under a blurring backdrop compared again (#411); `web.device` and the
`android-emulator-34` window (#411; found on the seventh sample, applied here for the first time). Nothing compares less than at the seventh run.

## Sample

- [ashish-kr09/GROCERY-MANAGMENT-SYSTEM-](https://github.com/ashish-kr09/GROCERY-MANAGMENT-SYSTEM-) ("GroceryMart", a fictional shop name) pinned at
  `f0e7e37fb93c5c9057b4defdbc6fa082f6f94d96`, MIT (`LICENSE`, "MIT License, Copyright (c) 2026 GroceryMart", checked at the pin). React 19, react-router-dom 7,
  Vite 6, plain CSS (no UI kit, no Tailwind), seeded data in code and localStorage, no network calls. 4,723 lines of js, jsx and css.
- Routes: `/`, `/customers`, `/customers/:id`, `/products`, `/billing`, `/billing/:id`, `/bills`, `/bills/:id`, `/reports`, `/settings` (ten, plus a catch-all).
- No images in the repository except an inline SVG favicon; no photos of people; no brand marks (checked by file list and grep at the pin: no avatar or photo
  hosts, no brand icon sets; the README's shields are not part of the application). Loads Inter and Instrument Serif from Google Fonts.
- **How it was found.** Criteria and ordering were written before any candidate was opened ([`SEARCH.md`](SEARCH.md), with the search log). 62 searches on the
  GitHub API (19 topics, MIT and Apache-2.0, not a fork, not archived, under 8 MB, pushed since 2025), 4,775 repositories, pre-filtered by `package.json`;
  about 570 without a root `package.json` were not examined, and only the first 200 results of each query were seen. Taken: the first in the fixed order that meets every requirement.
- **Two rulings made after candidates were opened** (disclosed): a mobile navigation drawer marked as a dialog does not count as the required in-page dialog
  (without this ruling `Cloudzyro/template-ecommerce-admin` would have been first); any third-party brand mark file in `public/` rejects a repository, used or not
  (Vite's leftover `icons.svg` with GitHub, X, Discord and Bluesky glyphs; without it two other repositories rank higher). Both read the criteria strictly; neither was
  chosen to favour this sample over another.
- Requirements checked on the web side (headless Chrome on Linux, `--device android-emulator-34`, 384 x 808 dp, on the judge commit): all 15 states reachable; every
  page exactly 384 dp wide (`doc.w`); two captures matched item for item (the largest difference 0.02 dp in a text width). **The dashboard (`/`) is 424 dp wide at this
  width and is not a state**; the menu is opened on `/customers`. No item of any state has its centre within 8 dp of the right edge (a known gap of the check:
  an item that straddles the edge can be in on one side and out on the other).

## States (15)

Every state starts from a fresh load with empty storage. The exact script is [`flow.json`](flow.json).

| State | Route | Reached by |
|---|---|---|
| customers | `/customers` | load (8 seeded customers, a table that scrolls sideways) |
| menu | `/customers` | tap "Toggle menu": the navigation drawer |
| customers-no-match | `/customers` | type `zzz` in the search field: the empty state |
| customer-form-invalid | `/customers` | tap "+ Add customer", submit empty: "Name is required" in the dialog |
| customer-detail | `/customers/:id` | tap "Ananya Sharma" |
| customer-delete-confirm | `/customers/:id` | then tap "🗑️ Delete": the confirm dialog |
| products | `/products` | load (39 seeded products) |
| products-scrolled | `/products` | scroll to 834 dp |
| product-form-invalid | `/products` | tap "+ Add product", submit empty |
| bills | `/bills` | load (8 seeded bills) |
| bill-detail | `/bills/:id` | tap "INV-0001" |
| reports | `/reports` | load |
| reports-scrolled | `/reports` | scroll to 430 dp |
| settings | `/settings` | load |
| settings-reset-confirm | `/settings` | tap "🗑️ Reset all data": the confirm dialog |

On Android the script taps and types by accessible name, the same names as in the web tree; the typed field is found by `Search name, phone, email, city…`
(`fieldNames` in `ci.json`, which is added with the port because the repository's test needs the port folder to exist; its content is fixed now:

```json
{
  "web": { "repo": "https://github.com/ashish-kr09/GROCERY-MANAGMENT-SYSTEM-", "sha": "f0e7e37fb93c5c9057b4defdbc6fa082f6f94d96",
           "install": "npm ci --ignore-scripts", "build": "npx vite build", "dist": "dist", "device": "android-emulator-34" },
  "flow": "packs/react-web-to-expo/proof/grocery/flow.json",
  "port": "packs/react-web-to-expo/examples/grocery-expo",
  "androidPackage": "dev.rewriteanything.grocery", "scheme": "grocery-expo",
  "device": { "width": 1080, "height": 2408, "density": 450 },
  "fieldNames": { "input[placeholder='Search name, phone, email, city…']": "Search name, phone, email, city…" }
}
```
). Scroll offsets are chosen on the web side so that no item edge is within 9 dp of the bottom of the screen.

## Method

- Web: `rwa web capture --device android-emulator-34`, headless Chrome, 384 x 808 dp at 2.8125x (the emulator's app area), frozen clock, seeded `Math.random`, animations off, light scheme, twice.
- Native: the Expo port as a debug build on the hosted emulator (`expo-dev-proof.yml`, API 34 google_apis x86_64, profile pixel_2, 1080 x 2408 at 450 dpi, light, UTC), Metro dev bundle, in-app tree source, twice. No physical phone.
- Check: `rwa web compare` with default tolerances (position 8 dp by edge, text size 15 %, control size 10 %, +4 dp slack, colour dE 14) and the declared look, `--flow`, `--noise` for web twice and native twice.
- Porting: one fresh agent that has not seen this lane. It gets the pack as it is at the judge commit, the original's source, this file, the flow, and web captures of the original
  taken on Linux at the judge commit with the run's window. It writes `PORT-LOG.md` as it goes, committed unedited. It never sees a native capture or a comparison of its port. It may run
  `tsc` and a bundle export.
- **No copying the answer** (LANE rule, pack `SKILL.md`): every number in the port comes from the original's source or a pack rule. Before the run the lane audits the port and its log
  and lists every literal it cannot trace to the source or a rule. If any is found, the port is not a port under that rule: the run still happens once and is recorded, and it cannot be a GO.

## Criteria (fixed now) and rules

GO only if ALL hold, in **one run**:

1. All 15 states PASS at the default tolerances, coverage >= 95 % per state, no waivers.
2. Web twice and native twice: 0 unmatched items, tolerances not widened.
3. 0 findings of any kind beyond the info notes.
4. The no-copying audit lists nothing.

Rules:
- **Run once**, with `judge_ref` set to the judge commit, after the port is merged, dispatched on `main` (or, if the workflow on main is no longer the judge's, on a branch that is the judge commit plus the merged port and this folder). The first run that counts is the verdict, whatever it says. Fixes after it are reported separately.
- **A state the port cannot reach is a FAIL** (a missing control, a name that differs, a crash, a red screen, a JavaScript error in `<state>.failed.log`).
- **Not a verdict, repeated unchanged and both runs published**, only when the artifacts show one of these: the run stopped before the comparison because of a download, the build service or the emulator (a port that does not compile is a FAIL); `judge.json` does not meet the conditions above; a web tree does not list the faces named below; or a state failed with no answer from the app on both launches, no fatal or JavaScript error in its `failed.log`, and the splash screen or the launcher in its `failed.png`. Anything else is a verdict.
- Fonts: every web tree lists Inter 400, 500, 600 and 700 and Instrument Serif 400 normal; customer-detail, customer-delete-confirm and bill-detail also Instrument Serif 400 italic. Font family itself is not compared.
- No change to the judge commit after the merge of this file. A checker fault found in the run is reported with the evidence, not fixed for this run.

## What the porter does not see

What the lane knew before the run about where the pack is silent and what the check does not measure is in
[`docs/trust/expo-sample8-limits.md`](../../../../docs/trust/expo-sample8-limits.md), written now and kept out of the pack.
