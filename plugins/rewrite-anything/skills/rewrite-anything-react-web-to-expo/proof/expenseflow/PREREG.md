# Eleventh sample: pre-registration (run once)

Written 19 December 2026, **before the port exists and before any native (Android) capture**. The web original was built and loaded in headless
Chrome only to check the requirements and to choose the states. Nothing was ported, and the port is not dry-run.

Why an eleventh sample: the tenth (FitPulse) was NO-GO, 0 of 13. Since then the pack has `a11y.09`, `a11y.10`, `text.14`, `stack.10` (#671) and
`determinism.09`, and both captures wait for the page's own short timeouts (#683, #701).

## Judge

**The run is judged by rewrite-anything commit `883ead2a30a97a618c0eb510496fccb431500985`** (`judge_ref` of `expo-dev-proof.yml`), main after #671, #683 and #701. Only the
port folder (`packs/react-web-to-expo/examples/expenseflow-expo`) and this folder come from the run's own ref. The run counts only if its `judge.json`
shows `judgeCommit` equal to the commit above, `walkerEqualsJudgeSnippet: true`, `workflowSameAsJudge: true` and `flowSha256` equal to
`199a2193e4e3794806c1c8d9741626e110a012b5b5c084183026a67cb0883024`.

**What the check compares less than at the tenth run:** screen content that a timeout of 5 s or less removes after a load or an action (a toast, a
flash message) is no longer compared: both sides now capture after it (#683, #701). No registered state below is such a message. Everything else is
compared as at the tenth run.

## Sample

- [nehal13-p/ExpenseFlow](https://github.com/nehal13-p/ExpenseFlow) pinned at `edec098155ce58861dd574dae979face64678761`, MIT (`LICENSE`, "MIT
  License, Copyright (c) 2026 Nehal Pal", checked at the pin). React 19, react-router-dom 7, Vite 5, plain CSS, recharts (SVG), lucide-react. Data
  seeded in code and kept in `localStorage`; no network call. 5,751 lines of jsx, js and css without tests. No `public/` folder and no images. Loads
  Inter from Google Fonts. Uses `alert()` and `confirm()` in places no registered state reaches. `package-lock.json` at the pin.
- Routes: `/`, `/transactions`, `/budgets`, `/goals`, `/analytics`, `/recurring`, `/categories`, `/reports`, `/settings` (nine, plus a catch-all).
- **How it was chosen: a new search** ([`SEARCH.md`](SEARCH.md)): the eighth sample's fixed order had no candidate left after samples 8 to 10.
  Criteria and ordering unchanged and committed before the search; this lane ran it and had read the earlier samples' records, so this is **not a
  held-out sample**.
- Requirement 4 details, read at the pin: a visible validation message ("Please enter a category name." in the Add Category dialog, `role="alert"`);
  in-page dialogs (Add Category, Add Recurring Payment, Add Goal, Create Budget); lists (transactions, categories); pages longer than the screen.
- The sidebar is an icon rail at this width (65 px, always on screen; its link labels are not drawn): there is no off-canvas menu, so `a11y.10` is
  not exercised.
- Requirements checked on the web side (headless Chromium on Linux, `--device android-emulator-34`, 384 x 808 dp, on the judge commit): all 14 states reached on both captures; every page exactly 384 dp wide (`doc.w`); the two captures identical (`rwa web compare`: 14 of 14 at 0.0 dp, 0 %, dE 0); every tree lists Inter 400, 500 and 700 (600 in 12 states); the category message and the four dialogs are in the page. One item has its centre within 8 dp of the right edge: the table header "Amount" in transactions-no-match, centred 6 dp **past** the edge (the table scrolls sideways), so it is outside the compared area; a port that draws it a few dp further left brings it in (the open right-edge gap). Captured on the fb Linux box with the web driver of #701's branch tip, whose `src/modes/app/drivers/web/` is byte-identical to the judge commit's.
  **`/settings` is 422 dp wide at this width and is not a state.** Adding a transaction opens a form below the fold that the first screen does not
  show, so it is not a state either.

## States (14)

Every state starts from a fresh load with empty storage. The exact script is [`flow.json`](flow.json).

| State | Route | Reached by |
|---|---|---|
| dashboard | `/` | load |
| dashboard-scrolled | `/` | scroll 600 |
| transactions | `/transactions` | load |
| transactions-no-match | `/transactions` | type "zzzz" into "Search transactions...", blur: the empty list |
| budgets | `/budgets` | load (no budget yet) |
| budget-create | `/budgets` | tap "Create Budget": the form dialog |
| goals | `/goals` | load |
| goal-add | `/goals` | tap "Add Goal": the dialog |
| recurring | `/recurring` | load |
| payment-add | `/recurring` | tap "Add Payment": the dialog |
| categories | `/categories` | load |
| category-invalid | `/categories` | tap "Add Category", tap "Create Category" with no name: "Please enter a category name." |
| reports | `/reports` | load |
| analytics | `/analytics` | load (recharts) |

`ci.json` (added with the port, as written here):

```json
{
  "web": { "repo": "https://github.com/nehal13-p/ExpenseFlow", "sha": "edec098155ce58861dd574dae979face64678761",
           "install": "npm ci --ignore-scripts --no-audit --no-fund", "build": "npx vite build", "dist": "dist", "device": "android-emulator-34" },
  "flow": "packs/react-web-to-expo/proof/expenseflow/flow.json",
  "port": "packs/react-web-to-expo/examples/expenseflow-expo",
  "androidPackage": "dev.rewriteanything.expenseflow", "scheme": "expenseflow-expo",
  "device": { "width": 1080, "height": 2408, "density": 450 },
  "fieldNames": {
    "input[placeholder='Search transactions...']": "Search transactions..."
  }
}
```

## Method

As for the tenth sample (web twice with `--device android-emulator-34`; the port as a debug build on the hosted emulator, in-app tree source, twice;
`rwa web compare` at default tolerances with the declared look, `--flow`, `--noise`), with **the porter's launch step**: before the port is merged
the porter runs `port-launch.yml` on its port as often as it needs (the port only: screenshots and opens/reached per route and state), and the last
launch's table is committed as `LAUNCH.md` in this folder. Porting: a fresh `claude -p` session with no access to the lane's notes, the pack at the
judge commit, the original's source, this folder and web captures of the original taken at the judge commit. **No copying the answer**: the lane
audits the port before the run and publishes the audit.

## Criteria (fixed now) and rules

GO only if ALL hold, in **one run**: all 14 states PASS at the default tolerances with coverage >= 95 % and no waivers; web twice and native twice
give 0 unmatched items and tolerances not widened; 0 findings beyond the info notes; the no-copying audit lists nothing.

Rules as for the tenth sample: run once on `main` with `judge_ref` set to the judge commit after the port is merged; the first run that counts is
the verdict; a state the port cannot reach is a FAIL; not a verdict only for a stop before the comparison caused by a download, the build service or
the emulator, a `judge.json` that does not meet the conditions above, a web tree without the Inter faces of the pre-check, or a state that failed
with no answer from the app on both launches, no fatal or JavaScript error and the splash screen or launcher in its `failed.png`. A launch table that
is not all "yes" does not stop the run.

## What the porter does not see

[`docs/trust/expo-sample11-limits.md`](../../../../docs/trust/expo-sample11-limits.md), written now and kept out of the pack.
