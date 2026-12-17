# Ninth sample: pre-registration (run once)

Written 18 December 2026, **before the port exists and before any native (Android) capture**. The web original was built and loaded in headless
Chrome only to check the requirements below and to choose the states. Nothing was ported, and the port is not dry-run.

Why a ninth sample: the eighth (GroceryMart) was NO-GO at 0 of 15. Its five unreached states were the capture script (fixed, #476), the header
link's generated text was missing from the web tree (#480), and the pack got rules for the port faults it showed (#475). This sample tests the
check and the pack after those changes on an application nobody here has ported.

## Judge

**The run is judged by rewrite-anything commit `53bdd671b12d68f38b47b5f37d595d97af70735f`** (`judge_ref` of `expo-dev-proof.yml`), main after #475, #476 and #480. Before
anything is built, the run checks out the whole tree from that commit and takes only the port folder (`packs/react-web-to-expo/examples/admincore-expo`)
and this folder from its own ref.

The run counts only if its `judge.json` shows `judgeCommit` equal to the commit above, `walkerEqualsJudgeSnippet: true`, `workflowSameAsJudge: true`
and `flowSha256` equal to `71029213986fbb59d602e17fe49013730568a73b9ab28cf92bcd22351337f981` (the sha256 of [`flow.json`](flow.json) as committed here). Nothing in the check compares less than at the
eighth run.

## Sample

- [AliAl-ojeely/admin-core](https://github.com/AliAl-ojeely/admin-core) ("AdminCore") pinned at `4476552a5bad85e4843c35eb7f21e969a6ea8d62`, MIT
  (`LICENSE`, "MIT License, Copyright (c) 2026 Ali Nasser Al-Ojeely", checked at the pin). React 19, react-router-dom 7 (HashRouter), Vite, TypeScript,
  plain CSS, chart.js (canvas), react-icons (Feather set only). Demo mode is the default: seeded users and activity in localStorage, no network call
  (the REST provider and `axios` are used only with `VITE_DATA_MODE=rest`). 6,749 lines of ts, tsx and css. Its own logo is an inline shape; no photos.
- Routes: `/login`, `/`, `/users`, `/activity`, `/access`, `/settings` (six, plus a catch-all). `/access` is a module that is off by default and shows a
  status page: it counts as a route under requirement 4 as written, and it is **disclosed here as the reading that admits this sample** (five routes
  with content of their own otherwise). Every state starts at the login page, signs in with a demo account and navigates by tapping.
- **How it was chosen: the next in the fixed order of the eighth sample's search** ([`../grocery/SEARCH.md`](../grocery/SEARCH.md); criteria and
  ordering written before any candidate was opened, the search run once on 17 December). The eighth sample took the first candidate meeting
  requirements 1 to 8; this is the next one in the same order (group "no alert, chart", fewest lines away from 2,800 among those meeting 1 to 8). The lane
  saw the candidate table when the eighth sample was chosen; no new search was run and the order was not changed.
- Requirement 4 details, read at the pin: a visible validation message after submit ("Enter a valid email address." for `a@b`; an empty form shows
  only the browser's own `required` bubble, which is not in the page); in-page dialogs (`<dialog>` opened with `showModal()`: the user form, the delete
  confirmation); lists (users, activity); pages longer than the screen (dashboard 1,663 dp, users 1,225, customize 2,530).
- **Fonts:** the CSS asks for `Inter, 'Segoe UI', Arial, sans-serif` and loads no web font, so the browser draws Arial's substitute (Liberation Sans on
  the Linux pre-check box; the hosted runner resolves it the same way through fontconfig). Font family is not compared.
- Requirements checked on the web side (headless Chromium on Linux, `--device android-emulator-34`, 384 x 808 dp, on the judge commit): all 12 states reached on both captures; every page exactly 384 dp wide (`doc.w`); the two captures identical (`rwa web compare` of the two: 12 of 12 pass at 0.0 dp, 0 %, dE 0); no item centred within 8 dp of the right edge; the validation message is in the page in user-form-invalid. The pre-check captures used a fontconfig on the Linux box that maps the generic families to Roboto, as the hosted run does.

## States (12)

Every state starts from a fresh load with empty storage, on the login page. The exact script is [`flow.json`](flow.json).

| State | Reached by |
|---|---|
| login | load: the demo account picker |
| dashboard | tap "Administrator ..." |
| nav | dashboard, tap "Open navigation": the drawer |
| customize | dashboard, tap "Customize dashboard" |
| customize-scrolled | customize, scroll to 608 dp |
| users | dashboard, tap "Manage users" |
| users-no-match | users, type `zzz` in "Search users…": the empty state |
| user-form-invalid | users, tap "Add user", type "Test User" and "a@b", tap "Save changes": the validation message |
| delete-confirm | users, tap "Delete Amelia Hassan": the confirm dialog |
| activity | dashboard, tap "View all activity" |
| settings | dashboard, open the drawer, tap "Settings" |
| viewer | tap "Viewer ...": the dashboard of the read-only account |

On Android the script taps and types by accessible name, the same names as in the web tree; typed fields are found by the names in `fieldNames` of
`ci.json`, fixed now:

```json
{
  "web": { "repo": "https://github.com/AliAl-ojeely/admin-core", "sha": "4476552a5bad85e4843c35eb7f21e969a6ea8d62",
           "install": "npm ci --ignore-scripts", "build": "npx vite build", "dist": "dist", "device": "android-emulator-34" },
  "flow": "packs/react-web-to-expo/proof/admincore/flow.json",
  "port": "packs/react-web-to-expo/examples/admincore-expo",
  "androidPackage": "dev.rewriteanything.admincore", "scheme": "admincore-expo",
  "device": { "width": 1080, "height": 2408, "density": 450 },
  "fieldNames": {
    "input[placeholder='Search users…']": "Search users…",
    "dialog input[minlength='2']": "Name",
    "dialog input[type='email']": "Email"
  }
}
```

The scroll offset was chosen on the web side so that no item edge is within 9 dp of the bottom of the screen (the dashboard has no such offset;
its scrolled state was replaced by the customize panel's before the registration).

## Method

As registered for the eighth sample: web twice with `--device android-emulator-34`; the port as a debug build on the hosted emulator, in-app tree
source, twice; `rwa web compare` at default tolerances with the declared look, `--flow`, `--noise`. Porting: one fresh `claude -p` session with no access
to the lane's notes, the pack at the judge commit, the original's source, this folder, and web captures of the original taken at the judge commit; it
logs in `PORT-LOG.md`. **No copying the answer**: before the run the lane audits the port for numbers read from the captures and publishes the audit.

## Criteria (fixed now) and rules

GO only if ALL hold, in **one run**: all 12 states PASS at the default tolerances with coverage >= 95 % and no waivers; web twice and native twice give
0 unmatched items and tolerances not widened; 0 findings of any kind beyond the info notes; the no-copying audit lists nothing.

Rules (as for the eighth sample): run once, dispatched on `main` with `judge_ref` set to the judge commit, after the port is merged; the first run that
counts is the verdict. A state the port cannot reach is a FAIL. Not a verdict, repeated unchanged and both runs published, only when the artifacts show
a stop before the comparison for a download, the build service or the emulator; a `judge.json` that does not meet the conditions above; or a state that
failed with no answer from the app on both launches, no fatal or JavaScript error in its `failed.log`, and the splash screen or the launcher in its
`failed.png`. No change to the judge commit after the merge of this file; a checker fault found in the run is reported, not fixed for this run.

## What the porter does not see

Where the pack is silent and what the check does not measure: [`docs/trust/expo-sample9-limits.md`](../../../../docs/trust/expo-sample9-limits.md),
written now and kept out of the pack.
