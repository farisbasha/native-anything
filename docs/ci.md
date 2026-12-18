# CI

Three tiers, plus the GitHub Action other projects use to put a proof report on their pull requests.

## The three tiers

| Tier | Workflow | Runs | What it checks |
|---|---|---|---|
| 1 | `.github/workflows/ci.yml` | every push and pull request | build, lint, typecheck, unit tests, committed reports validate (schema v0), judge self-test is current, waiver audit, every pack (`pack check`, `--strict` for verified and stable packs), the pack catalog builds, npm package contents, committed badges are current, the Action itself (dogfood, below) |
| 2 | `.github/workflows/proofs.yml` | when `packs/`, an example proof, the schema or the badges change | `scripts/check-proofs.mjs`: every showcase report a pack links validates and its board exists; every [proof ledger](proof-ledger.md) entry is intact (hash, trusted repository), migrated entries name a green run of this repository; packs the ledger counts as verified or stable pass `--strict` |
| 3 | `.github/workflows/version-ci.yml` | monthly, and on demand | newest Expo, React Native, Xcode and Compose versions: assess and build smoke; opens (or updates) one issue when something breaks. See [Monthly version CI](#monthly-version-ci) |

The hosted reproduction of an API proof (Docker on an ubuntu runner) is `.github/workflows/api-proof.yml`, see
[API proofs on hosted runners](api-proofs.md). Its results go to the [proof ledger](proof-ledger.md); the weekly and
monthly re-proofs are `.github/workflows/proof-schedule.yml` ([freshness](proof-freshness.md)). The same for a web-to-web pair
(Chrome on an ubuntu runner) is `.github/workflows/web-proof.yml`, see [Web proofs on hosted runners](web-proofs.md).

## Fast CI

The account runs 20 hosted jobs at once, shared by CI, the recorders and the long hosted proofs. Every job, and every
`needs:` hop, waits for a slot of its own: in the run that started this work, jobs that ran for 6 to 22 seconds waited more than
ten minutes. So `ci.yml` uses few jobs:

| Job | What it holds |
|---|---|
| `test` (Node 20 and 22) | build, lint, tests and every check that needs the build. The judge self-test and the agent evals are single-threaded, so they run side by side: `scripts/ci-bg.mjs start` begins them, and each has its own named `wait` step that prints its log and fails with it |
| `small-checks` | the checks that take seconds: the changelog fragment (advisory) and the Next.js backend ports. Each step runs even when an earlier one failed |
| `action` | the Action on committed reports. Alone because it holds a write token |
| `ci-ok` | the one required check |

Rules, pinned by `test/workflows-ci.test.ts`:

- **`ci-ok` needs every job that is not advisory, and each must have succeeded.** Failed, cancelled and skipped all fail it. It
  keeps `if: always()`, because GitHub [counts a skipped job as success, even for a required
  check](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-jobs-with-conditions):
  with `!cancelled()`, cancelling a run would make its commit mergeable. So no CI job is skipped by path; a check
  that should not always run decides that inside its own step, and an unknown path runs it.
- **A check shorter than a minute is a step, not a job**, with a name that says what failed.
- **A new push cancels the older commit's work** on the same pull request. `brand.yml` and the docs build cancel the run.
  `ci.yml` cancels job by job, so the new push does not wait for the `ci-ok` of the old one, which still runs and fails there.
- **Pull requests and main never share a concurrency group** in any workflow: one would drop the other's waiting run.
- **A dropped CI run on main is expected.** Merges close together share one queue: the running one finishes, GitHub keeps only
  the newest waiting one and marks those between as cancelled. The newest commit is always tested, and it contains theirs. When
  it is red, look at every merge since the last green run.
- **Proof, ledger, label and evidence workflows never share such a queue**: a dropped run there loses a proof or a comment.
- **A proof matrix runs at most 3 jobs at once** (`max-parallel: 3`), so one run with many pairs leaves runners for CI. Nothing is
  dropped, the rest waits its turn.

Looked at and left as they are (17 Dec, measured):

- **One recorder for Label and PR evidence.** Label is 3 jobs on every pull request push (recorder, `pr`, `label`), evidence 3 on
  about two pushes in three. One recorder saves one job per push, but the evidence path filter lives on its recorder's trigger:
  with one recorder, the privileged evidence half would start on every pull request and decide from the API. Fewer privileged runs
  is the better trade than one short job.
- **Skipping CI jobs by path.** After the changes above the longest path is `test`; skipping saves little there, and a skipped job
  would have to count as success in `ci-ok`, one more way to skip something by mistake.

To stop a whole CI run by hand, a normal cancel is not enough while runners are busy: `ci-ok` waits for a runner to say that the run
failed. Use `gh api -X POST repos/<owner>/<repo>/actions/runs/<run-id>/force-cancel`.

To add a check: a step in `test` when it needs the build, a step in `small-checks` when it does not. To add a slow one, give it a
`start` line and a `wait` step.

## When the ledger moves

The [proof ledger](proof-ledger.md) changes without a pull request. When a proof fails today, the README table, a poster or a committed
report can still call that pack verified. `scripts/check-proofs.mjs` finds every such disagreement; who it stops depends on where it runs:

| Where | A disagreement |
|---|---|
| a pull request that brought it (it is not on the base commit with the same ledger) | fails `ci-ok` |
| a pull request that changes the claim (README table, pack files, the report, the poster list), or code the checks run (`scripts/`, `src/core/`, `src/commands/`, `src/cli*`, package files) | fails `ci-ok` |
| any other pull request | a warning that names the pack and the run |
| CI on main, and `ledger-drift.yml` after every ledger publish and every merge that touches a claim | fails, and one issue (label `ledger-drift`) names the pack and the run; it closes by itself |

When the base cannot be read, the pull request fails. A broken report or a missing board is not a ledger question: that fails everywhere,
and so does `pack check --strict` of a pack the ledger counts as verified (its own CI step).
The way out is a proof that passes again, or a pull request that takes the claim back. Nobody edits the ledger.

### Ledger facts

The numbers the repository shows (README pack table, verified-packs badge, `brand/posters/*.png`, `facts.json`, `pack-status.json`) come
from the ledger, so a new ledger run can make main red. `.github/workflows/ledger-facts.yml` keeps them current:

- **Triggers:** after every successful `Proof ledger (publish)` run, daily at 06:23 UTC, and by hand (`workflow_dispatch`; input
  `dry_run` regenerates and checks but pushes nothing).
- **What it does:** pulls the ledger, refreshes every committed showcase report the ledger contradicts
  (`node scripts/refresh-showcase.mjs --write`: the report becomes the ledger entry's own `report.json`, byte for byte, and the
  `findings.json` / `report.html` / board beside it come from that run's artifact, matched by the report's sha256; a pack whose
  `proof/README.md` names `Showcase run: <id>` is left alone, and a pack whose artifact cannot be matched stays as it is and is
  still reported), syncs the plugin copies (`rwa agents sync`), then runs `node build.mjs facts` in `brand/` and
  `node scripts/readme-facts.mjs --packs --write`.
  Nothing changed: it stops (and closes its pull request if one is open). Something changed: it renders the posters in Chrome,
  then runs the checks (`build.mjs --check`, `readme-facts`, `check-proofs.mjs` in the strict main mode) and only then pushes ONE
  branch, `bot/ledger-facts`, rebuilt from main each time (force-pushed: do not commit to it), and opens or updates ONE pull
  request labelled `ledger-facts`. It refuses to push if the regeneration touched anything but generated paths. The ledger is only read.
- **Nothing is weakened:** the drift checks are untouched (strict on main, warn-only on unrelated pull requests, the one
  `ledger-drift` issue, which now links to this pull request). The bot only produces the files those checks expect.
- **CI on the bot's pull request:** a pull request opened with the default `GITHUB_TOKEN` does **not** start `pull_request`
  workflows, so `ci-ok` would never appear and branch protection would block it forever. `workflow_dispatch` is the one event the
  default token may start, so the workflow runs `ci.yml` on the branch that way (`ci.yml` has a `workflow_dispatch` trigger; its
  concurrency group is per run, so it never drops a main run). That run reports a normal `ci-ok` on the head commit. It runs in the
  strict main mode, stricter than a pull request run, and the dispatch is repeated on every update of the branch.
- **Repository setting:** Settings > Actions > General > "Allow GitHub Actions to create and approve pull requests" must be on, or
  `gh pr create` fails with the default token.
- **Merging:** a maintainer merges it (`gh pr merge --squash`) once its `ci-ok` is green. Auto-merge is deliberately not enabled:
  a merge made by the default token would not start CI on main, and a person looking at the diff of posters is cheap. A follow-up
  may enable auto-merge on `ci-ok` once the diffs prove boring.
- **A finding it cannot fix** (for example a committed showcase report that differs from the ledger) is named in the pull request
  body; the `ledger-drift` issue stays open until a person fixes it.

## PR evidence

`.github/workflows/pr-evidence.yml` puts **one sticky comment** on a pull request that touches the proof, and removes
it when there is nothing to say. It lists:

- **packs changed**, with the status the [proof ledger](proof-ledger.md) gives them before and after;
- **waivers added or removed** (masks, flat colours, ignored labels, entries in a config's or report's `waivers`);
  "1 waiver added" is the line a reviewer looks for;
- **thresholds changed**, with the loosened ones in bold (a lower ink match, a larger frame distance or cluster size);
- **committed verdicts that flipped** (a committed report going from pass to fail, or an item changing status);
- for a **judge change** (scoring, built-in waivers, comparators, the API comparison): the self-test table before and
  after (planted defects caught, false alarms), or a reminder to regenerate `docs/trust/selftest.json`.

Committed evidence: every capture set that backs a recorded report must reproduce its numbers offline (`scripts/trust/check-captures.mjs`; two screens per set on every pull request in `ci.yml`, every screen of every set weekly and on changes to the judge in `capture-repro.yml`). See [docs/trust/reproducing-captures.md](trust/reproducing-captures.md).

Trust rule: GitHub's recommended split, so it also comments on fork pull requests. `pr-evidence-record.yml` runs on
`pull_request` with no token permissions and records only the pull request number; `pr-evidence.yml` starts on
`workflow_run` when it finishes and runs only the default branch's code (`rwa ci evidence`) in a job with a read-only
token. The recorded number is untrusted (the recorder's file comes from the pull request): `scripts/pr-run.mjs` checks it
against the run's head commit through the API. The pull request's tree is read as data into `head/`: it parses JSON and
YAML and hashes files, it never runs a script, a test or an install from `head/`, and it does not follow symlinks. A
second job, which checks out nothing, writes the comment. The comment informs; it never fails the pull request.
Locally: `rwa ci evidence --base <checkout> --head <checkout>`.

### Pull request workflows: the recorder split

`label.yml`, `pr-evidence.yml` and `proof-request.yml` act on pull requests with a write token, so they follow the same
pattern ([GitHub's guidance](https://gh.io/securely-using-pull_request_target)); no workflow uses the privileged pull request
trigger, and `test/workflows-pr-split.test.ts` fails if one does.

| Unprivileged recorder (`pull_request`, `permissions: {}`) | Privileged half (`workflow_run`, default-branch code) |
|---|---|
| `label-record.yml`: opened, reopened, synchronize | `label.yml`: labels by path from the API's changed file names (issues: `issues` opened, as before) |
| `pr-evidence-record.yml`: same, with the proof paths | `pr-evidence.yml`: computes the evidence, sticky comment |
| `proof-request-record.yml`: labeled `run-proof` | `proof-request.yml`: checks the consent, runs the hosted proofs ([API proofs](api-proofs.md#who-runs-the-hosted-proof)) |

Rules for the privileged half: the only value read from the recorder's artifact is the pull request number (digits, one
small file); the pull request must be open and its head must be the run's head commit and repository; every other fact
comes from the API; no `${{ }}` expression is written into a `run:` block. A first-time contributor's fork run needs a
maintainer's approval (repository setting), so labels and the evidence comment appear after that approval.

The hosted macOS reproduction of the Streakly proof is its own workflow, see
[Reproducing the iOS proof on a hosted runner](#reproducing-the-ios-proof-on-a-hosted-runner).

## The GitHub Action

`action.yml` at the repository root. It checks a proof report (v0), posts or updates **one sticky pull request
comment** per report (summary table, worst findings with fix hints, link to the HTML board), uploads the board as an
artifact, sets a commit status `rewrite-anything/<tag>` and fails the step when the report is worse than `fail-on`.

```yaml
permissions:
  contents: read
  pull-requests: write   # the comment
  statuses: write        # the commit status
steps:
  - uses: actions/checkout@v7
  - uses: farisbasha/rewrite-anything@main
    with:
      report: proof/proof-report.v0.json    # a committed report
      board: proof                           # file or folder uploaded as the artifact
      fail-on: high                          # high | medium | any | none
```

Inputs (all optional except what the mode needs):

| Input | Meaning |
|---|---|
| `mode` | `report` (default): check a committed report, nothing is run. `api`: run `rwa prove api --config` first. `app`: run `rwa prove --all --config`, write the board and convert it to a report (needs a runner with Xcode and a simulator, or an Android device) |
| `config`, `report`, `board` | the config for a run; the report to check; the board (file or folder) to upload. For `api` and `app` the action chooses the output locations when `report` and `board` are empty |
| `fail-on` | `high`: any failing screen or high-severity finding. `medium`: also close/candidate screens and medium findings. `any`: anything that is not a clean pass. `none`: report only |
| `tag` | names the report; several reports on one pull request each keep their own comment |
| `comment`, `status` | switch the comment or the commit status off |
| `command`, `version` | what to run; default `npx --yes rewrite-anything@<version>`. `command: node dist/src/cli.js` tests a checkout |

Outputs: `verdict`, `headline` (for example `5/5 screens pass`), `failed`, `report`, `artifact-url`.

Notes:

- The comment and the status need a token that can write. On pull requests from forks the token is read-only: the action
  logs a warning, still writes the job summary, uploads the artifact and still fails on `fail-on`.
- The same logic is available locally: `rwa ci check <report> --fail-on high --out comment.md --json` (exit 2 when the
  report fails the threshold, 1 when it is not a valid report).
- The decision is made by the report's own numbers. No model is involved.

This repository runs the Action on its own committed reports in the `action` job of `ci.yml`: the Streakly (SwiftUI)
report must stay match (`fail-on: any`) and the Gin vs Express report is shown but never fails the job.

## Badges

`rwa badge <report> [--out dir] [--name base] [--label text]` writes `<base>.svg` and `<base>.json`, a
[shields.io endpoint](https://shields.io/badges/endpoint-badge) payload. The text is `proof 5/5 match ✓` for an app
report and `API check 42/385 match` for an API report; green when everything passes, yellow from 80 percent, orange from
40 percent, red below.

The badges in the README are committed in `docs/badges/` and regenerated by `node scripts/badges.mjs`; tier 1 fails
when one no longer matches its report, so a badge cannot claim more than the report behind it.

## Monthly version CI

`.github/workflows/version-ci.yml` runs on the 2nd of every month and on demand (`workflow_dispatch`). Three independent jobs:

| Job | Runner | What it does |
|---|---|---|
| `expo-assess` | ubuntu | newest `create-expo-app` template, `npm install`, then `rwa assess` must read it as an Expo app and `rwa inventory` must find routes |
| `ios-toolchain` | macos-26 | newest non-beta Xcode: the SwiftUI port compiles (`examples/streakly-swiftui/build.sh`), and a fresh newest Expo app prebuilds, runs `pod install` and builds with `xcodebuild` (Release, simulator) |
| `compose-toolchain` | ubuntu | newest stable Android Gradle Plugin, Kotlin and Compose BOM (read from Google Maven and Maven Central) are written into a copy of the Compose port, which must build (`assembleDebug`) |

When any job fails, the `report` job opens one issue labelled `version-ci` (or comments on the open one) with the run
link. It is a smoke test of the toolchain, not a proof run: it builds and reads, it does not compare screens.
A red run can also mean a new release needs a newer Gradle wrapper or SDK than the example pins; that is the signal
the example needs a bump.

## Reproducing an Android proof on a hosted emulator

`.github/workflows/android-proof.yml` (manual, `workflow_dispatch`; also runs on pull requests that change it) runs the Android
driver on a GitHub-hosted `ubuntu-latest` runner with KVM, so an Android proof can be reproduced without a phone. It is modelled on
`ios-proof.yml`, is `continue-on-error` while the results are being understood, and uses only GitHub-owned, SHA-pinned actions
(the emulator is booted by `scripts/android-emulator.sh` from the SDK on the runner; Flutter is cloned at a pinned tag).

```sh
gh workflow run android-proof.yml \
  -f config=examples/streakly-flutter/rewrite-anything.config.json \
  -f to_framework=flutter -f noise_floor=true \
  -f structural=examples/streakly-flutter/gate/capture-structural.mjs
gh run download <run-id> -n android-proof -D out/        # board, proof-report.v0.json, structural report
```

| Input | Meaning |
|---|---|
| `config` | Config in the repo; screens and apps come from it (`device` is overridden to the emulator) |
| `screens` | Space-separated screen names, empty for all |
| `appearance` | `light` or `dark` (overrides the config) |
| `noise_floor`, `captures` | Also measure the original against itself first |
| `from_framework`, `to_framework` | Recorded in the report |
| `original` | `build` (the pinned Streakly commit, built for x86_64, debuggable) or `run:<run-id>:<artifact>` (an APK from another run) |
| `flutter` | Install the Flutter SDK (default on) |
| `original_build` | Command that builds any original instead of the Streakly one. It runs with `ORIG_OUT`, `SOURCE_REPO`, `SOURCE_SHA` set and must leave `$ORIG_OUT/original.apk` (example: `examples/streaks-expo/original/build-original.sh`). Use with `source_repo`, `source_sha`, `env_prefix` |
| `native_build` | Command that builds the port for x86_64; empty uses the config's `native.build` (Flutter builds read `FLUTTER_TARGET_PLATFORM=android-x64`) |
| `structural` | A script that writes `original/`, `original-b/`, `flutter/`, `flutter-b/` element trees; the job then runs `rwa web compare` with the noise runs |
| `extra_args` | Appended to `rwa prove` (default `--frames`) |

The emulator is API 34, `google_apis`, x86_64, profile `pixel_6`, default animation scales (zero scales stop the Reanimated original from settling), headless with software GPU
(`swiftshader_indirect`). The report records the runner, the image and the profile (`--env`). **An emulator capture is not a physical-device
capture**: fonts, the rasteriser and the system bars differ, so numbers from this workflow are never mixed with the A22 numbers in one comparison.
The original is built for x86_64 only (its Release APK would not run on the emulator otherwise) and cached by commit.
The job uploads the board, the proof report (schema v0), the run folders and the structural report as the `android-proof` artifact.

A run is recorded in the [proof ledger](proof-ledger.md) only when it is dispatched on `main`, light, all screens, with the original built in the job, and the config and target name a pack: `examples/streakly-compose/rewrite-anything.config.json` with `to_framework=jetpack-compose` (`expo-to-compose`) or `examples/streakly-flutter/rewrite-anything.config.json` with `to_framework=flutter` (`expo-to-flutter`), or `examples/streaks-expo/rewrite-anything.config.json` with `to_framework=react-native-expo`, `original_build`, and the pinned Streaks `source_repo` and `source_sha` (`flutter-to-expo`). The `Which pack this run is a ledger proof for` step decides; anything else is not recorded.

The entry's stack is written by `scripts/android-proof-meta.mjs` and names what was measured: an Expo original's Expo and React Native versions, a Flutter pack's Flutter version, an Android Views original's views library, language and targetSdk (read from its `app/build.gradle` at the pinned commit) with the port's Compose BOM and Kotlin. Never Expo for a Views original.

## Reproducing the iOS proof on a hosted runner

`.github/workflows/ios-proof.yml` (manual dispatch, also on changes to the example) builds the Streakly original (Expo
SDK 58, Release, pinned commit), builds the SwiftUI port, boots a simulator on a hosted macOS runner, runs
`rwa prove --all`, and uploads the board, the converted report, the captures and a comparison with the committed
report (`scripts/compare-reports.mjs`) as the `ios-proof-board` artifact. Inputs: `runner`, `config`, `screens`,
`appearance`, `noise_floor`, `captures`, `extra_args`. A cold run takes about 55 minutes (the Release build of the
original alone is about 20 minutes); the built `.app` is cached per commit, runner and iOS version.

**First result (run 49634998367, macos-26, iOS 26.5, Xcode 26.6; the committed proof was made on iOS 26.4, Xcode 26.4):
the verdicts do not fully reproduce, 4 of 5 screens.**

| Screen | Committed | Hosted | Ink committed | Ink hosted |
|---|---|---|---|---|
| settings | pass | pass | 98.94 | 98.94 |
| new | pass | pass | 99.83 | 99.83 |
| edit | pass | pass | 99.82 | 99.82 |
| today | pass | close | 98.93 | 98.96 |
| habit | pass | pass | 99.67 | 99.67 |

Four screens match to the second decimal. Today has a higher ink score than the committed run but a largest solid diff
cluster of 151 px² against the limit of 150, so it is `close`. The threshold was not changed. The likely cause is the
OS and Xcode version (text rendering of the live date on that screen); it was not isolated. That first run is kept for history; see the later runs below.

**Later run (49715778179, same runner, iOS 26.5, Xcode 26.6, after the iOS driver and TextKit changes): 5 of 5
screens reproduce**, Today at ink 98.89 (reports in
[`examples/streakly-swiftui/proof-hosted/light`](../examples/streakly-swiftui/proof-hosted/light)). It was a
`workflow_dispatch` run on a branch, not a ledger entry, so the status above does not change until the proof ledger
records a passing hosted run.

What "verified" means for iOS packs, given this: a proof is verified when this workflow, run on the project's runner
image, reproduces the committed verdicts for every screen. Differences of the kind above are either fixed in the port
or the committed report is regenerated from the hosted run and shown as the proof.

**Ledger run (49778233481, dispatched on main, macos-26, iOS 26.5, Xcode 26.6): 5 of 5 screens pass in light mode**
(ink: settings 99.43, new 99.96, edit 99.95, today 98.99, habit 99.77; largest diff cluster at most 124 px²). The workflow
uploads the report and a `proof-meta.json` (`isolation: shared-user`) as the `ios-proof-ledger` artifact and
`prove-publish.yml` writes an attested entry to the [proof ledger](proof-ledger.md), so `expo-to-swiftui` is `verified`
(hosted macOS, shared user). Only a light, all-screens run of the pack config dispatched on main is recorded; pull-request
runs never write the ledger. The Flutter pack is recorded the same way from its own iOS config
(`examples/streakly-flutter/rewrite-anything.ios.config.json` with `to_framework: flutter`, pack `expo-to-flutter`).

**Dark mode (run 49987302292, same runner, the dark config `rewrite-anything.dark.config.json` with its dark flats; report committed in `examples/streakly-swiftui/proof-hosted/dark/`): 5 of 5 screens pass** (ink: settings 99.57, new 99.96, edit 99.95, today 99.80, habit 99.58), after pack rule text.11 (#349). Dispatch dark with the dark config, not the light config with `appearance: dark`: the `appearance` input changes the appearance, not the flats. The earlier dark run 49833826615 did that and its 5 of 5 was wrong (Settings 95.51 with the dark flats, see [trust/ink-consistency.md](trust/ink-consistency.md)); the judge's flats guard now fails such a run with a config error.
