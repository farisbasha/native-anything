# Twelfth sample: pre-registration (run once)

Written 19 December 2026, **before the port exists and before any native (Android) capture**. The web original was built and loaded in headless
Chrome only to check the requirements below and to choose the states. Nothing was ported, and the port is not dry-run.

Why a twelfth sample: the eleventh (ExpenseFlow) was NO-GO, 6 of 14. Since then the pack has `form.13` and `form.14`, both sides name a form field as
the accessibility tree does (#756), and the Android capture brings a field into view before typing as Chrome's `focus()` does (#765).

## Judge

**The run is judged by rewrite-anything commit `fb6601c068da7ed120e1f79ed7452f6390e681ec`** (`judge_ref` of `expo-dev-proof.yml`), main after #756 and #765. Only the port
folder (`packs/react-web-to-expo/examples/staynest-expo`) and this folder come from the run's own ref. The run counts only if its `judge.json`
shows `judgeCommit` equal to the commit above, `walkerEqualsJudgeSnippet: true`, `workflowSameAsJudge: true` and `flowSha256` equal to
`5ae41fe96742483c09e198acecf5d08ac11d3a072fbb3bddc51f68d6655f1fae`.

**What the check compares less than at the eleventh run:** a form field whose only name was its own value is unnamed on both sides (Chrome's
accessibility tree names it so), so a value is compared as the field's value and no longer as its name. Everything else is compared as at the
eleventh run. **Not in this judge:** #758 (relation findings and the position tolerance), which waits for a second reviewer.

## Sample

- [PreciousBharath/STAYNEST-HOTEL-BOOKING-APP](https://github.com/PreciousBharath/STAYNEST-HOTEL-BOOKING-APP) ("StayNest") pinned at
  `d9dc3cb0d7a6894d9ad2e11f7736ac04677ab32f`, MIT (`LICENSE`, "MIT License, Copyright (c) 2026 Bharath", checked at the pin). React 18,
  react-router-dom 6, Vite 5, plain CSS, recharts (SVG), lucide-react. Data seeded in code and kept in `localStorage`; a local demo account (sign-in
  by a button) and local registration (`crypto.subtle` hash); no network call. 4,543 lines of jsx, js and css. No images; the only pictures are README
  screenshots. Loads Plus Jakarta Sans from Google Fonts. Uses `confirm()` in one place no state reaches. **No lockfile at the pin**: the registered
  install is `npm install`.
- Routes: `/login`, `/register`, `/`, `/hotel/:id`, `/map`, `/trips`, `/wishlist`, `/insights`, `/host`, `/profile`, `/settings` (eleven, plus a catch-all).
- **How it was chosen: a new search** ([`SEARCH.md`](SEARCH.md)), criteria committed before it ran; the first that meets requirements 1 to 8 in the fixed
  ordering. The lane ran it and has read the earlier samples' records, and **StayNest shares the tenth sample's author and shell**: not held out, and
  not independent of the tenth.
- Requirement 4 details, read at the pin: a visible validation message ("Passwords do not match" on the register form); in-page dialogs ("New listing"
  on the host page, "Cancel booking?" on trips); lists (explore, trips, wishlist); pages longer than the screen; a closed off-canvas menu.
- Requirements checked on the web side (headless Chromium on Linux, `--device android-emulator-34`, 384 x 808 dp, with a build whose web driver
  is byte-identical to the judge commit's, on the fb box): all 15 states reached; every page exactly 384 dp wide (`doc.w`); captures `pa` and `pc` identical (`rwa web compare`: 15 of 15 at 0.0 dp,
  0 %, dE 0); every tree lists Plus Jakarta Sans 400 to 700; no item centred within 8 dp of the right edge. A second capture (`pb`) had no web font in
  its profile tree (Google Fonts did not answer the fb box that time) and differed in that state only; the third agreed with the first.
  **`/hotel/:id` is 422 dp wide at this width and is not a state** (so its booking dialog is not either).

## States (15)

Every state starts from a fresh load with empty storage. Signed-in states start at their route, land on the login page, and tap "Try the demo
account". The exact script is [`flow.json`](flow.json).

| State | Route | Reached by |
|---|---|---|
| login | `/` | load (redirected to the login page) |
| register | `/register` | load |
| register-mismatch | `/register` | type a name, an e-mail, two different passwords, tap "Create account": "Passwords do not match" |
| explore | `/` | demo sign-in |
| menu | `/` | demo sign-in, tap "Menu" |
| explore-no-match | `/` | demo sign-in, type "zzzz" into "Hotel name, area…", blur |
| trips | `/trips` | demo sign-in |
| trips-cancel | `/trips` | demo sign-in, tap "Cancel": the "Cancel booking?" dialog |
| wishlist | `/wishlist` | demo sign-in |
| insights | `/insights` | demo sign-in (recharts) |
| host | `/host` | demo sign-in |
| host-new | `/host` | demo sign-in, tap "New listing": the dialog |
| profile | `/profile` | demo sign-in |
| settings | `/settings` | demo sign-in |
| map | `/map` | demo sign-in |

`ci.json` (added with the port, as written here):

```json
{
  "web": { "repo": "https://github.com/PreciousBharath/STAYNEST-HOTEL-BOOKING-APP", "sha": "d9dc3cb0d7a6894d9ad2e11f7736ac04677ab32f",
           "install": "npm install --ignore-scripts --no-audit --no-fund", "build": "npx vite build", "dist": "dist", "device": "android-emulator-34" },
  "flow": "packs/react-web-to-expo/proof/staynest/flow.json",
  "port": "packs/react-web-to-expo/examples/staynest-expo",
  "androidPackage": "dev.rewriteanything.staynest", "scheme": "staynest-expo",
  "device": { "width": 1080, "height": 2408, "density": 450 },
  "fieldNames": {
    "input[placeholder='Your name']": "Your name",
    "input[placeholder='you@example.com']": "you@example.com",
    "input[placeholder='Password']": "Password",
    "input[placeholder='Repeat password']": "Repeat password",
    "input[placeholder='Hotel name, area…']": "Hotel name, area…"
  }
}
```

## Method

As for the eleventh sample (web twice with `--device android-emulator-34`; the port as a debug build on the hosted emulator, in-app tree source, twice;
`rwa web compare` at default tolerances with the declared look, `--flow`, `--noise`), with the porter's launch step (`port-launch.yml`, the port only,
the last table as `LAUNCH.md`). Porting: a fresh `claude -p` session with no access to the lane's notes, the pack at the judge commit, the original's
source, this folder and web captures of the original taken with the judge's web driver. **No copying the answer**: the lane audits the port before the
run and publishes the audit.

## Criteria (fixed now) and rules

GO only if ALL hold, in **one run**: all 15 states PASS at the default tolerances with coverage >= 95 % and no waivers; web twice and native twice
give 0 unmatched items and tolerances not widened; 0 findings beyond the info notes; the no-copying audit lists nothing.

Rules as for the eleventh sample: run once on `main` with `judge_ref` set to the judge commit after the port is merged; the first run that counts is
the verdict; a state the port cannot reach is a FAIL; not a verdict only for a stop before the comparison caused by a download, the build service or
the emulator, a `judge.json` that does not meet the conditions above, a web tree without the Plus Jakarta Sans faces of the pre-check, or a state that
failed with no answer from the app on both launches, no fatal or JavaScript error and the splash screen or launcher in its `failed.png`. A launch table
that is not all "yes" does not stop the run.

## What the porter does not see

[`docs/trust/expo-sample12-limits.md`](../../../../docs/trust/expo-sample12-limits.md), written now and kept out of the pack.
