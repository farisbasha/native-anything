# What each mode needs to reach `verified`

A pack is `verified` when the [proof ledger](proof-ledger.md) holds an attested, passing entry for it: a report made by
this repository's own workflow, on a registered reference, with the project's configuration. This page lists, per mode,
what exists, what is missing and what a new proof has to provide. Nothing here is promised ahead of its result: a row
says "done" only when a ledger entry exists, and "blocked" with the reason when it does not.

## What every mode provides (the ledger contract)

A judge workflow, running code from the default branch only, produces:

1. `proof-report.v0.json` (schema v0, `rwa report validate`), written by `rwa` itself;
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
| iOS (simulator, macOS) | `ios-proof.yml` (in `prove-publish.yml`) | **Done for `expo-to-swiftui`**: the dispatched run 49778233481 (macos-26, iOS 26.5, Xcode 26.6, light, all 5 screens pass) wrote an attested ledger entry with `isolation: shared-user`, and `rwa ledger verify --attest` and `rwa pack check` pass (verified). Dark mode passes 5 of 5 on the same runner with the dark config and its dark flats (run 49987302292, report committed under `examples/streakly-swiftui/proof-hosted/dark/`, not a ledger entry; it replaces run 49833826615, which was judged with the light flats) | Nothing technical. Re-dispatch **iOS proof (hosted macOS)** on main after a port change (`port-changed` shows when). A core maintainer reads the port source before promotion (shared-user). Only a light, all-screens run of the pack config on main is recorded |
| Web to web (Vue, Angular to React, React to Next.js) | `web-proof.yml` (in `prove-publish.yml`) | **Done for `vue-to-react`, `angular-to-react` and `react-vite-to-nextjs`**: the dispatched runs 49682185037, 49887974216 and 49910092674 wrote attested entries and the three packs are `verified` (see [web-proofs.md](web-proofs.md)). The workflow builds the port in a token-less job, loads it in Chrome in a second token-less job, and judges the two sets of captures as data in the judge job from the judge commit; `rwa web report` folds the structural and the pixel result into one proof report v0 | Nothing for those three (re-proofs: the weekly and monthly schedule does not run web proofs yet; dispatch again after a port change, `port-changed` shows when needed). Other pairs: add a `web-proof.json` folder (`rwa new web-proof`) |
| Web to Expo (structural) | none yet | **Blocked** by the report format: `react-web-to-expo` emits `rwa.structural-report.v0`, which is not a proof report | The web-to-web fold (`rwa web report`) shows the way: one result per state, comparators listed in `comparators`. The Web to Expo pair needs its own report builder (Chrome against Android, no pixel comparator), then a hosted proof |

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

- [ ] A judge job that runs `rwa` from the default branch and writes `proof-report.v0.json`.
- [ ] A build job for the port with `permissions: {}`; its output is one artifact the judge loads.
- [ ] `proof-meta.json` with the stack versions (probes or labels), the port tree, the isolation level.
- [ ] The workflow name added to `prove-publish.yml`.
- [ ] A registered reference (pinned commit, licence read from the file) and a README with the numbers and the limits.
- [ ] One maintainer-dispatched run, then `rwa ledger show <pack>` and `gh attestation verify` on its report.
