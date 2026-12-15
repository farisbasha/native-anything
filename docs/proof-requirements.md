# What each mode needs to reach `verified`

A pack is `verified` when the [proof ledger](proof-ledger.md) holds an attested, passing entry for it: a report made by
this repository's own workflow, on a registered reference, with the project's configuration. This page lists, per mode,
what exists, what is missing and what a new proof has to provide. Nothing here is promised ahead of its result: a row
says "done" only when a ledger entry exists, and "blocked" with the reason when it does not.

## What every mode provides (the ledger contract)

A judge workflow, running code from the default branch only, produces:

1. `parity-report.v0.json` (schema v0, `rwa report validate`), written by `rwa` itself;
2. `proof-meta.json`: `pack`, `kind` (`prove`, `repro`, `fresh`), `judgeSha` (a commit on `main`), the port's commit and
   git tree, the stack versions actually used, optionally `pr` and `isolation` (`scripts/api-proof/meta.mjs` writes it);
3. an artifact with both, uploaded by a job started by `workflow_dispatch` or `schedule`.

Add the workflow's name to the `workflow_run` list in `.github/workflows/prove-publish.yml` (and its artifact name
prefix in the download step). The publish workflow does the rest: validate, attest, append to the ledger. The port is
built in a separate job with no token and treated as an opaque thing to run.

## Per mode

| Mode | Proof workflow | State today | What blocks `verified`, and what unblocks it |
| --- | --- | --- | --- |
| API (Docker, Linux) | `api-proof.yml` | **Done** for three packs: express-to-fastify, flask-to-fastapi, spring-to-nestjs. Entries are `migrated` until the first dispatched proof adds an attested one | Nothing technical. A maintainer dispatches "API proof (hosted)" once; weekly and monthly re-proofs then run by themselves ([freshness](proof-freshness.md)). The Laravel-to-Express target of the review still needs its own proof folder |
| Android (emulator) | `android-proof.yml` (arrives with the Flutter and Android proof pull request, #67) | **Blocked on that pull request.** The `expo-to-compose` proof ran on a real phone (A22), not on a hosted runner | Merge #67; run the emulator proof; if the hosted emulator changes a verdict, record what moved (device, API level, image) next to the proof. The workflow must upload the report and `proof-meta.json` like the API one and be added to `prove-publish.yml`. A real-phone report stays a showcase and never counts |
| iOS (simulator, macOS) | `ios-proof.yml` | **Not verified: 4 of 5 screens reproduce on the hosted runner** (run 49634998367, macos-26, iOS 26.5; see [CI](ci.md#reproducing-the-ios-proof-on-a-hosted-runner)). `today` is `close` at 151 px² against the limit of 150 | Either fix the port so `today` passes on the hosted image, or regenerate the shown proof from the hosted run; never change the threshold to make it pass (the PR evidence comment flags loosened thresholds). Then convert the run into the ledger contract (the report and `proof-meta.json` with `isolation: shared-user`) |
| Web to web (Vue, Angular to React) | `web-proof.yml` (dispatch and `workflow_call`; **not yet in `prove-publish.yml`**) | **Blocked on the ledger contract.** The workflow reproduces a pair on a hosted runner and uploads the captures, but it writes `rwa.structural-report.v0` and `rwa.web-pixel-report.v0`, not `parity-report.v0.json`, and it builds the port and judges in one job. So nothing from it can enter the ledger and `vue-to-react` stays `experimental` | Ledger lane: (1) fold the structural and pixel reports of one pair into a parity report v0 (same work as the Web to Expo row); (2) split `web-proof.yml` into an unprivileged `build-port` job and a judge job from the judge commit, like `api-proof.yml`; (3) emit `proof-meta.json` (browser build, fonts, stack versions); (4) add the workflow name to `prove-publish.yml`. Until then a maintainer-dispatched run is evidence in the pack's proof README only |
| Web to Expo (structural) | none yet | **Blocked** by the report format: `react-web-to-expo` emits `rwa.structural-report.v0`, which is not a parity report | Fold the structural report into parity report v0 (review section 5.2), then add a hosted proof |

### iOS: the shared-user label

An iOS simulator app runs as the runner's own user, in the same job as the judge, so it could in principle read or
change the judge's files. Until the judge runs from captures in a further fresh job, an iOS ledger entry carries
`isolation: shared-user`; the catalog then shows "verified (hosted macOS, shared user)", and a core maintainer reads
the port source before the pack is promoted. API ports run in a container and Android ports in the emulator's sandbox,
which keeps the judge's files out of reach.

### A hosted runner can change a verdict

If a proof passes on a maintainer's machine and not on the hosted runner (the iOS `today` screen), the hosted result is
the one that counts for `verified`. Say so in the proof's README, with the runner image, OS and tool versions, and keep
both reports; do not average them and do not move a threshold.

## Adding a proof for a new mode (checklist)

- [ ] A judge job that runs `rwa` from the default branch and writes `parity-report.v0.json`.
- [ ] A build job for the port with `permissions: {}`; its output is one artifact the judge loads.
- [ ] `proof-meta.json` with the stack versions (probes or labels), the port tree, the isolation level.
- [ ] The workflow name added to `prove-publish.yml`.
- [ ] A registered reference (pinned commit, licence read from the file) and a README with the numbers and the limits.
- [ ] One maintainer-dispatched run, then `rwa ledger show <pack>` and `gh attestation verify` on its report.
