# Tenth sample: pre-registration (run once)

Written 18 December 2026, **before the port exists and before any native (Android) capture**. The web original was built and loaded in headless
Chrome only to check the requirements below and to choose the states. Nothing was ported, and the port is not dry-run.

Why a tenth sample: the ninth (AdminCore) was NO-GO because its port never opened. Since then the porter launches its own port before the
registered run (`contrib.pack-app.05`, `port-launch.yml`: the port only, no original, no comparison), the web driver no longer lists content that
is not rendered (a closed `<details>`), and the pack has `routing.13` and `a11y.08`.

## Judge

**The run is judged by rewrite-anything commit `ad0869207e9dd3512191069bb5f543d3f1fe1a20`** (`judge_ref` of `expo-dev-proof.yml`), main after #513, #516 and #517 (`ad086920`). Only the port
folder (`packs/react-web-to-expo/examples/fitpulse-expo`) and this folder come from the run's own ref. The run counts only if its `judge.json` shows
`judgeCommit` equal to the commit above, `walkerEqualsJudgeSnippet: true`, `workflowSameAsJudge: true` and `flowSha256` equal to `5559747eead0dba2248a0246dc1968ac9e525d321fb901efc9e123a093ae8bd5`.
Nothing in the check compares less than at the ninth run.

## Sample

- [PreciousBharath/FITPULSE-SMART-WORKOUT-TRACKER](https://github.com/PreciousBharath/FITPULSE-SMART-WORKOUT-TRACKER) ("FitPulse") pinned at
  `b74bed3453a85bd71b2951ac61ee38a1108409ae`, MIT (`LICENSE`, "MIT License, Copyright (c) 2026 Bharath", checked at the pin). React 18,
  react-router-dom 6, Vite 5, plain CSS, recharts (SVG), lucide-react. Data in localStorage; a local demo account (sign-in by a button) and local
  registration (`crypto.subtle` hash); no network call. 4,197 lines of jsx, js and css. No `public/` folder; the only images are README screenshots.
  Loads Plus Jakarta Sans from Google Fonts. Uses `confirm()` in two places that no state reaches.
- Routes: `/login`, `/register`, `/`, `/session`, `/exercises`, `/programs`, `/history`, `/body`, `/challenges`, `/profile`, `/settings` (eleven, plus a
  catch-all).
- **How it was chosen: the next in the fixed order of the eighth sample's search** ([`../grocery/SEARCH.md`](../grocery/SEARCH.md)), after the eighth
  and ninth samples; no new search, the order unchanged. It was listed there as meeting requirements 1 to 8.
- Requirement 4 details, read at the pin: a visible validation message ("Passwords do not match" on the register form); an in-page dialog (the "Add
  exercise" picker on the session page); lists (exercises, history); pages longer than the screen.
- Requirements checked on the web side (headless Chromium on Linux, `--device android-emulator-34`, 384 x 808 dp, on the judge commit): all 13 states reached on both captures; every page except `/programs` exactly 384 dp wide (`doc.w`); the two captures identical (`rwa web compare`: 13 of 13 at 0.0 dp, 0 %, dE 0); every tree lists Plus Jakarta Sans 400 to 700 (800 in today, menu and challenges); no item centred within 8 dp of the right edge; the mismatch message and the picker dialog are in the page. Captured on main `c25aa619` (same web driver as the judge commit: #516 does not touch it), with a fontconfig that maps the generic families to Roboto as the hosted run does.
  **`/programs` is 438 dp wide at this width and is not a state.**

## States (13)

Every state starts from a fresh load with empty storage. Signed-in states start at their route, land on the login page, and tap "Try the demo
account". The exact script is [`flow.json`](flow.json).

| State | Route | Reached by |
|---|---|---|
| login | `/` | load (redirected to the login page) |
| register | `/register` | load |
| register-mismatch | `/register` | type a name, an e-mail, two different passwords, tap "Create account": "Passwords do not match" |
| today | `/` | demo sign-in |
| menu | `/` | demo sign-in, tap "Menu" |
| exercises | `/exercises` | demo sign-in |
| exercises-chest | `/exercises` | demo sign-in, tap "🏋️ Chest" |
| session | `/session` | demo sign-in |
| session-add | `/session` | demo sign-in, tap "Add exercise": the picker dialog |
| history | `/history` | demo sign-in |
| body | `/body` | demo sign-in |
| challenges | `/challenges` | demo sign-in |
| settings | `/settings` | demo sign-in |

`ci.json` (added with the port, as written here):

```json
{
  "web": { "repo": "https://github.com/PreciousBharath/FITPULSE-SMART-WORKOUT-TRACKER", "sha": "b74bed3453a85bd71b2951ac61ee38a1108409ae",
           "install": "npm install --ignore-scripts --no-audit --no-fund", "build": "npx vite build", "dist": "dist", "device": "android-emulator-34" },
  "flow": "packs/react-web-to-expo/proof/fitpulse/flow.json",
  "port": "packs/react-web-to-expo/examples/fitpulse-expo",
  "androidPackage": "dev.rewriteanything.fitpulse", "scheme": "fitpulse-expo",
  "device": { "width": 1080, "height": 2408, "density": 450 },
  "fieldNames": {
    "input[placeholder='Your name']": "Your name",
    "input[placeholder='you@example.com']": "you@example.com",
    "input[placeholder='Password']": "Password",
    "input[placeholder='Repeat password']": "Repeat password"
  }
}
```

## Method

As for the ninth sample (web twice with `--device android-emulator-34`; the port as a debug build on the hosted emulator, in-app tree source, twice;
`rwa web compare` at default tolerances with the declared look, `--flow`, `--noise`), plus **the porter's launch step**: before the port is merged
the porter runs `port-launch.yml` on its port as often as it needs (the port only: screenshots and opens/reached per route and state; it never sees
the original's captures beyond the web references it was given, nor a comparison), and the last launch's table is committed as `LAUNCH.md` in this
folder. Porting: a fresh `claude -p` session with no access to the lane's notes, the pack at the judge commit, the original's source, this folder and
web captures of the original taken at the judge commit. **No copying the answer**: the lane audits the port before the run and publishes the audit.

## Criteria (fixed now) and rules

GO only if ALL hold, in **one run**: all 13 states PASS at the default tolerances with coverage >= 95 % and no waivers; web twice and native twice
give 0 unmatched items and tolerances not widened; 0 findings beyond the info notes; the no-copying audit lists nothing.

Rules as for the ninth sample: run once on `main` with `judge_ref` set to the judge commit after the port is merged; the first run that counts is
the verdict; a state the port cannot reach is a FAIL; not a verdict only for a stop before the comparison caused by a download, the build service or
the emulator, a `judge.json` that does not meet the conditions above, a web tree without the Plus Jakarta Sans faces of the pre-check, or a state that
failed with no answer from the app on both launches, no fatal or JavaScript error and the splash screen or launcher in its `failed.png`. A launch
table that is not all "yes" does not stop the run: the run happens once and its result is recorded.

## What the porter does not see

[`docs/trust/expo-sample10-limits.md`](../../../../docs/trust/expo-sample10-limits.md), written now and kept out of the pack.

## Amendment (18 December 2026, after the first dispatch, before any comparison)

The first dispatch of the registered run ([50215911783](https://github.com/farisbasha/rewrite-anything/actions/runs/50215911783)) stopped in its
first step: the registered install command `npm ci --ignore-scripts` needs a lockfile, and the original has none at the pinned commit. The web pre-check
had fallen back to `npm install`, so the lane did not see it. This is a fault of the registration, not of the port or the infrastructure: nothing was
built for the port, nothing was captured and nothing was compared. The install command in `ci.json` is changed to `npm install --ignore-scripts
--no-audit --no-fund` (what the pre-check used); without a lockfile the original's dependencies resolve to the newest versions within its ranges on the
day of the run, which the web pre-check also did. Nothing else changes: judge commit, flow hash, states, criteria. The run is dispatched once more and
that run is the verdict.

Judge commit ID after the history rewrite of 18 December 2026 (`docs/trust/history-rewrite-2026-12-18.md`): the registered judge
`ad0869207e9dd3512191069bb5f543d3f1fe1a20` is now `c7485ca9af3b2884f058f205ab4bdfb24130a94c` on main, with the same tree, so the judge is
identical. The run is dispatched with `judge_ref` `c7485ca9af3b2884f058f205ab4bdfb24130a94c`.
