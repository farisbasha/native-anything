# Web proofs on hosted runners

A web-to-web pair (Vue to React, Angular to React, ...) is "proven" when someone else can run the same proof from the same
commit and get the same report. This page describes how a proof is reproduced in this repository's CI on GitHub-hosted ubuntu
runners (the Chrome on the image is the one browser for both sides), how its result enters the [proof ledger](proof-ledger.md),
and how to add a pair. The method and the numbers of the first pair are in [web-to-web.md](web-to-web.md).

Nothing runs on a maintainer's machine and nothing needs a device or a secret.

## What you need on your machine

| Tool | Why |
|---|---|
| Node 22 | builds `rwa`, runs the scripts of the proof folder |
| Chrome or Chromium (`CHROME_BIN`) | captures both sides |
| git, bash | the original is cloned at its pinned commit |
| pnpm, npm | whatever the original and the port need to build (the pair's scripts say) |

A Linux box is the easiest place. A macOS machine works for a pair whose build scripts do (pixel results then only compare with
captures made on that machine: do not mix machines in one comparison).

## A proof is a folder

`packs/<pack-id>/examples/<name>/` (any `packs/*/examples/*/web-proof.json` is picked up, so adding a folder adds a proof):

```text
web-proof.json       the manifest below
build-original.sh    <out-dir>: clones the original at its pinned commit (full 40-character SHA) and builds it
build-port.sh        <port-source-dir> <out-dir>: builds the port; the only step that runs the port's own scripts
flow.json            the states to capture (docs/web-to-web.md, "The loop")
mock-api/            optional: the offline server both apps read; started on mockApi.port during every capture
<portDir>/           the port's source: code, small, no build outputs
README.md            what it is, the numbers, how to reproduce, limits
gate.sh              optional: everything above in order, for a local run
```

`web-proof.json`:

```json
{
  "schema": 0,
  "id": "vue-to-react-conduit",
  "title": "RealWorld (Conduit): Vue 3 to React 19",
  "pack": "vue-to-react",
  "from": { "framework": "vue", "version": "3.5" },
  "to": { "framework": "react", "version": "19" },
  "flow": "flow.json",
  "devices": ["galaxy-a22-5g", "desktop-1280"],
  "portDir": "react-conduit",
  "buildOriginal": "build-original.sh",
  "buildPort": "build-port.sh",
  "mockApi": { "script": "mock-api/server.mjs", "port": 18095 },
  "stack": [{ "id": "react", "version": "19", "package": "react" }],
  "failOn": "any"
}
```

`stack` is optional: each entry is shown in the [version matrix](proof-freshness.md#what-the-catalog-shows). With `package`, the
hosted run records the version installed in the port's `node_modules` after the build, so the monthly `fresh` run shows which
version moved. `build-port.sh` must honour `RWA_FRESH=1` (the monthly run: ignore the lockfile and install the newest versions
the ranges allow); `check.mjs` refuses a script that does not mention it.

`failOn` is what the hosted run must reach for the job to be green: `any` (every state passes both comparators, what `verified`
needs) or `none` (report only; use it while a port is still being fixed). Optional fields for a port that runs on a server:

```json
{
  "app": "tennis-shop",
  "portServer": { "script": "start-port.sh", "port": 18096 },
  "pageChecks": { "console": true, "withoutJavaScript": ["home", "product"] }
}
```

- `app`: the slug of this application. Required for every proof of a pack after its first one; the ledger then counts the pack as
  [proven on N applications](proof-ledger.md#more-than-one-application), and needs every one of them to pass.
- `portServer`: `start-port.sh <built-dir> <port>` starts the port's server in the foreground (`exec`), for example `next start`. It
  runs in the capture job, which has no token, next to the mock API; the port is captured at that address instead of from a static
  folder. The built folder must hold everything the server needs (its production `node_modules` too).
- `originalServer`: the same for an original that cannot be served as files, for example a PHP site such as WordPress:
  `start-original.sh <built-dir> <port>` runs in the judge job (read-only token) after `build-original.sh`, in the foreground, and must
  stop what it started when it gets SIGTERM. Use it only when the original renders on a server: a static original is served as files.
  `startSeconds` (both servers, default 60, at most 600) is how long the capture waits for the first answer. The two servers may use the
  same port: the sides are captured one after the other, so a port of a site that writes absolute addresses can answer at the original's.
- `reset`: `reset.sh original|port` runs before every capture run of that side (both runs of the noise pair and each retry), after its
  server is up. Use it when a side keeps data that the flow changes: a database that a sign-in or a form writes to. Without it the second
  run starts from what the first one wrote and the noise pair differs (on `nextjs/saas-starter` a state that invites a new member shows
  "Invitation sent" in the first run and "already been sent" in the second). The script must put the side back to the same data each
  time and leave its server answering.
- `original`: `{ "repo": "https://github.com/<owner>/<app>", "sha": "<40-character commit>" }`, the original this proof builds. The
  judge job records it in the ledger entry; `check.mjs` refuses a `sha` that does not appear in `build-original.sh`. It is what an
  application alias is checked against ([proof-ledger.md](proof-ledger.md#application-aliases)).
- `pageChecks.console`: the captures record console errors and uncaught exceptions, and a state fails when the port reports one that
  the original does not. This is how a hydration mismatch is caught: React repairs the page, so the settled screenshot looks right.
- `pageChecks.withoutJavaScript`: for these states the address is loaded once more with JavaScript off, and the structure check compares
  that page with the original's loaded page. Only HTML rendered on the server with its data passes. Pixels and structure of the
  settled page cannot tell a server render from a fetch in the browser.

A state fails when any of its checks fails, and each check is listed in the report's `comparators`.

Both build scripts read the API address from
`WEB_PROOF_API` (default `http://127.0.0.1:18095`, the same value the workflow sets) and bake it into the app.

`node scripts/web-proof/check.mjs` validates every folder (CI runs it): the manifest, the files it names, executable scripts and a
full pinned SHA in `build-original.sh`.

## Reproduce it yourself

```bash
npm ci && npm run build
RWA=$PWD/dist/src/cli.js packs/vue-to-react/examples/conduit/gate.sh /tmp/conduit-work
```

`gate.sh` is five steps, the same ones the workflow runs, each a script you can call alone:

| Step | Script | Output |
|---|---|---|
| build the original | `build-original.sh <out>` | the built Vue app |
| build the port | `build-port.sh <src> <out>` | the built React app |
| capture one side, twice per viewport | `scripts/web-proof/capture.sh <pair> <app> original\|port <out>` | `<out>/<device>/<side>-a`, `-b`: a screenshot and an element tree per state |
| judge | `scripts/web-proof/compare.sh <pair> <original-out> <port-out> <out>` | per viewport `structural.json`, `pixel.json`, `pixel-tolerant.json`, `pixel-noise-original.json`, diff images; then `proof-report.v0.json` |
| summary | `scripts/web-proof-summary.mjs <out>` | a table per viewport |

## The report: one proof report v0 for both comparators

`rwa web report <out> --flow flow.json --title ... --from vue --to react` (called by `compare.sh`) folds the structural and the pixel
result of every viewport into **one** `proof-report.v0.json`, the format the ledger takes:

- one result per state and viewport (`article@desktop-1280`), `pass` only when the structure check **and** the replica check pass it;
  the reasons of each comparator are listed with a `structure,` or `replica:` prefix; the metrics carry the pixel numbers and a
  `structure` object;
- `comparator` is the combined comparator older readers know (`web-same-browser`, thresholds: the pixel budget and its source, the
  structural tolerances); the optional `comparators` array lists the two that decided. A reader that does not know `comparators`
  ignores it, and it never changes `summary.verdict`;
- `noiseFloor` is the original against itself (`measured` only when both comparators had their noise pairs), and the pixel budget is
  derived from it (0 px when clean);
- a hand-typed pixel budget looser than the floor appears in `waivers` with its justification;
- a state the flow lists that no comparator produced fails the report; a viewport missing one of the two comparators is an error.

## The hosted workflow

`.github/workflows/web-proof.yml` ("Web proof (hosted)"), started by hand (Actions tab, `pair` = an id or `all`) or called by the
schedule. Four jobs; the port's code never runs in a job that has a token:

| job | token | runs | output |
|---|---|---|---|
| `plan` | read | `scripts/web-proof/plan.mjs` lists every `web-proof.json`; git only for the port commit and tree | the matrix |
| `build-port` | none (`permissions: {}`) | the pair's `build-port.sh` (from **`judge_ref`**) on the sources of **`port_ref`**: the port's own npm scripts run here and nowhere else | the built port, plain files |
| `capture-port` | none | loads the built port in Chrome and captures it twice per viewport | screenshots and element trees (data) |
| `judge` | read | checks out **`judge_ref`**, builds `rwa`, builds and captures the original from its pinned commit, judges the two sets of captures **as data**, writes the report, validates it, gates on `failOn` | `proof-report.v0.json`, `proof-meta.json`, the captures and diffs, as an artifact |

A pull request therefore cannot change how it is judged: the flow, the build scripts, the pin and `rwa` come from the judge commit.
The remaining exposure is the port's JavaScript running in headless Chrome without Chrome's own sandbox (hosted runners do not
allow it), in a job with no token, no secrets and nothing worth reading; dispatch the workflow for refs a maintainer has read anyway.

### Into the ledger

The weekly (`repro`) and monthly (`fresh`) runs of [proof freshness](proof-freshness.md) call this workflow too, with one automatic
retry before a failure counts. A run started by `workflow_dispatch` or the schedule is picked up by `prove-publish.yml` (it lists "Web proof (hosted)"): it
validates the report as data, recomputes the verdict, attests the report and appends an entry for the pack, exactly as for API proofs
([how an entry gets in](proof-ledger.md#how-an-entry-gets-in)). `proof-meta.json` carries `mode: web`, the judge commit, the port commit
and git tree, and the stack versions the judge itself used (Chrome, node, the runner image; the two framework labels come from
`web-proof.json`). Check it with `rwa ledger pull && rwa ledger show <pack>` and `rwa ledger verify --attest`. First entry: `vue-to-react`, run 49682185037, attestation verified. Second: `angular-to-react`, run 49887974216. Third: `react-vite-to-nextjs`, run 49910092674.

```bash
gh workflow run web-proof.yml -f pair=vue-to-react-conduit
```

A `run-proof` label on a pull request runs the same workflow as a preview for the web proof folders the pull request touches
(see [Who runs the hosted proof](#who-runs-the-hosted-proof)); a preview never writes the ledger.

## Who runs the hosted proof

- **A maintainer, for the ledger:** dispatch "Web proof (hosted)" from `main` (judge and port both `main`), or with `port_ref` set to a
  pull request's commit after reading it. Only that path writes the ledger.
- **A contributor, for a preview:** open the pull request, a maintainer reads it and adds the label `run-proof`. The workflow
  [proof-request.yml](../.github/workflows/proof-request.yml) runs for every `packs/*/examples/*/` web folder the pull request touches
  and every `examples/api-*/` API folder, pinned to the commit as it was when the label was added (only a label added by someone with
  write, maintain or admin access counts; see [the recorder split](ci.md#pull-request-workflows-the-recorder-split)). When the folder already exists on
  the base commit, the BASE supplies the flow, scripts and pins and only the port comes from the pull request; a folder that is new in
  the pull request is judged by its own scripts (a preview: the maintainer must have read them first). The result is a comment on the
  pull request; the label is removed so new commits need a new look.

## Add another pair

1. `rwa new pack <from>-to-<to>` and pick the web driver (or reuse a pack of the same direction).
2. `rwa new web-proof <pack-id> <name>` writes the folder above with every `TODO(proof)` to fill.
3. Pick an MIT (or other permissive) sample with a real router and a deterministic data source; pin the commit in `build-original.sh`.
4. Write the flow file, the mock API and the port. Run `gate.sh` until every state passes both comparators at 0 px; report every state,
   including the failing ones. Add seeded defects like [`mutants.sh`](../packs/vue-to-react/examples/conduit/mutants.sh).
5. Open the pull request, add `run-proof` for a preview, ask a maintainer for the ledger run.

## Sign-in and the frozen clock

The page's clock is frozen (2 March 2026 unless the flow says otherwise), the browser's cookie jar is not. An application that sets
a cookie "for one hour" from the page's clock sets one that has already expired, and the sign-in is lost without an error: both sides
then show the sign-in page and match. Put `"now": "2030-01-15T09:00:00Z"` in the flow file, and look at the original's signed-in captures
before you trust them. For a control without text (an icon button, a `div` with a handler) use `{ "click": "<css selector>" }`.

## Dialogs

A page that calls `alert`, `confirm` or `prompt` stops until the dialog is answered. The capture answers each one as a person who clicks
OK (`confirm` is accepted, `prompt` gets its default text) and writes it, in order, under `dialogs` in the state's `<state>.page.json`
(with `--console`). Dialogs are recorded, not compared: no check reads them yet.

## Behaviour: keys, Enter and selects

`type` sets a field's value and fires one `input` event, which is enough for React, Vue and Angular forms. Older code often listens
to the keyboard instead: jQuery `.on('keyup')`, AngularJS `ng-keyup`, a validation plugin that checks on `keyup` or `focusout`, a tag
field that adds its tag on Enter. For those use real key events:

| Action | What the page receives |
|---|---|
| `{ "keys": { "selector": "<css>", "text": "<s>" } }` | focus, then per character `keydown`, `keypress`, `input`, `keyup` |
| `{ "press": "Enter", "selector": "<css>" }` | one key (`Enter`, `Tab`, `Escape`, `Backspace`, `ArrowDown`, `ArrowUp`, `Space` or one character) on the focused element, or on `selector` after focusing it; Enter in a form field submits the form as it does for a person |
| `{ "select": { "selector": "<css>", "value": "<v>" } }` | the option is chosen, then `input` and `change` |

## Pages that load other pages, and script animations

**A new page.** A `tap`, `click` or `press` that loads another page (a link, a form submitted the classic way, a handler that sets
`location.href` after a request) is followed: the capture waits for the new page, lets it settle and restarts its random sequence, as
after a `start` address. So is a `start` or `goto` address whose page sends the visitor on while it loads (a dashboard that redirects
to the sign-in page when nobody is signed in). Multi-page sites (most jQuery applications) are captured this way.

**Script animations.** The page's clock is frozen by default, so an animation that times itself with `Date.now()`, as jQuery's
`fadeIn`, `fadeOut`, `slideUp` and `animate` do, never ends: the capture shows a half-faded state no person sees. CSS animations
and transitions are switched off for the capture and are not affected. For such a page put `"clock": "running"` in the flow file:
the clock starts at `now` (or the default date) on each page load and runs at real speed, and a `wait` after the action lets the
animation finish. A page that shows seconds or a live timer then differs between two captures; the noise floor shows it.

A flow with an action the driver does not know (a misspelt verb, `hover`) is refused when it is read; before, the action was skipped
and the state was captured without it.

## A state that did not load

A state is judged only when both pages loaded. It is reported "not captured", and fails a proof, when:

- a capture is missing (the flow could not reach the state, the capture stopped), or
- a capture has no visible element at all (a blank page, a crash before the first render, #650), or
- the port's page threw an uncaught exception the original's did not (recorded with `--console` in `<state>.page.json`) **and**
  shows none of the landmarks and headings of the original's state (at least two, matched by role, element and words): the
  application replaced the whole page with its own error ("Application error: a client-side exception has occurred"). Either
  signal alone is not enough: a guard or redirect defect shows another page without an exception, which is a real difference and
  is judged as usual, and a page can throw and still draw. Hidden and visually hidden items are not part of the shell.

When every capture is there, the original's page loaded and only the port's page did not render (the last two cases on the port
side), the state also carries `notLoaded: "port"`. In a planted-defect run the runners print `blank` for it instead of `error`, and
the row counts as **caught** ("the page did not render") when the clean control row rendered the same states: the defect broke the
page a visitor sees. Everything else that is not captured (a missing capture, the original not loading, a build failure, a capture
server crash) stays `error`, neither caught nor missed.

Re-judged on the captures of the newest ledger run of each web pair (17 pairs, 622 states over both viewports): the exception-and-shell rule fires on no port
state and on no noise pair of the original, and on none of 5,962 desktop pairings of one state's original with another state's port
(a wrong page without an exception). Without `--console` (the runners of angular-to-react, angularjs-to-angular,
angularjs-to-react, jquery-to-react, react-vite-to-nextjs conduit and vue-to-react) the exception is not recorded and the rule
cannot fire; such an error page is judged as a page. The runners of codeigniter-to-laravel, gatsby-to-nextjs,
nextjs-pages-to-app-router and react-vite-to-nextjs tennis-shop score from the proof report and do not print `blank` yet.

## Limits

The capture serves the built folder the way a static host does: the file, then `<path>.html`, `<path>/index.html`, the export's `404.html` (status 404), then the single-page fallback `index.html`, so a multi-page export such as Next.js `output: 'export'` can be proven. Same browser on both sides; fonts and the browser build change pixels, so compare captures of one run only. Behaviour after the
first paint, scrolling, hover and focus, animations and dark mode are not covered, and server rendering only for the states a proof lists
in `pageChecks.withoutJavaScript`
([what is not proven](web-to-web.md#what-is-not-proven)). The port's JavaScript runs unsandboxed in a token-less job (above).
