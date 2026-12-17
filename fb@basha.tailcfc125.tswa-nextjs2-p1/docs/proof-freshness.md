# Proof freshness

One green badge over an old proof is the main way the claim "this pack is verified" would quietly stop being true.
Two scheduled jobs and a set of flags keep it honest. Everything is written to the [proof ledger](proof-ledger.md);
nothing is typed by hand.

## The two scheduled questions

| Job | When | Inputs | What a failure means | Effect |
| --- | --- | --- | --- | --- |
| `repro` | weekly (Monday) | locked: pinned original, the port as merged, lockfiles | the tool regressed, or the proof is flaky | after **one automatic retry** inside the judge job, the pack is `demoted` (status falls to `experimental`) and **one issue** is opened that mentions the pack's maintainers |
| `fresh` | monthly (the 1st) | newest versions the port's ranges allow (`docker build --pull --no-cache`, lockfile ignored via `RWA_FRESH=1`) | the ecosystem moved | the pack is flagged `stale`; the same single issue is opened; the status does not change |

Both are `.github/workflows/proof-schedule.yml`, which calls the hosted API proof workflow **and** the hosted web proof
workflow ([web proofs](web-proofs.md)) with `kind: repro` or `kind: fresh`: a verified web pack such as `vue-to-react` is
re-proven exactly like the API packs, with the same flags, issues and demotion. The publish workflow writes the entries and runs `scripts/proof-issues.mjs report`. A forced test:
Actions, **Proof schedule**, Run workflow, `kind: repro`, `pair: <id>`; a port that fails its proof gives exactly one
issue (the script opens at most one `proof-failed` issue per pack) and the next catalog build shows `demoted`; a
green rerun closes the issue and clears the flag.

Only the original stays pinned in a fresh run: it is the reference. The port's stack is what moves.

### Web proofs in the schedule

| | API proof | Web proof |
| --- | --- | --- |
| `repro` | locked rig, pinned original, port image as merged | pinned original, the port's lockfile (`npm ci`) |
| `fresh` | `docker build --pull --no-cache`, `RWA_FRESH=1` | `RWA_FRESH=1` in the port's `build-port.sh`: lockfile ignored, newest versions the ranges allow |
| retry | the judge job runs the proof once more | the original is captured again and judged against the **same** port captures (the port is not built or loaded a second time, so no port code runs in a job that has a token) |
| stack in the ledger | `stack` of `proof.json`, probed in the port image | `stack` of `web-proof.json`; an entry with `"package": "react"` gets the version installed in the port's `node_modules` (read in the build job, as data), plus Chrome, node and the runner image |

The retry covers a flaky capture of the original or of the compare; a flaky capture of the port shows as a failure (the
port is captured twice per viewport inside the run, so a port that changes between two captures fails by itself).
`plan` in the schedule decides which workflows a run calls: `all` (weekly and monthly) runs every API and every web proof; a
manual run with an id runs only the workflow that has that proof (`scripts/proof-schedule-plan.mjs`), and an id that exists
nowhere fails the run.

## Flags (shown next to the status)

| Flag | When | Cleared by |
| --- | --- | --- |
| `demoted` | the newest `prove` or `repro` entry did not pass (a passing one came before it) | a passing proof |
| `stale` | the newest proof is older than 120 days, or the newest `fresh` entry failed (the note names the versions that moved, and "new major" when one did) | a newer proof, or a passing fresh run |
| `unmaintained` | the failure issue got no answer from a listed maintainer for 60 days | a maintainer comment, or the issue closing |
| `archived` | the same, 180 days: the pack is not packaged in npm from the next release, and stays in the repository | a maintainer comment, or the issue closing |
| `port-changed` | the port folder in the checkout is not the tree that was proven | a new proof |

`unmaintained` and `archived` are markers (`<pack>/unmaintained.json`, `archived.json`) that the weekly sweep in
`prove-publish.yml` writes and removes next to the entries.

## What the catalog shows

`rwa pack catalog` (and the docs site) adds a **version matrix**: for each stack id of the newest passing proof, the
version used and its date, the newest version the last fresh run saw (and whether it passes), the waiver count of the
proof, the per-item pass rate over the last ten runs with the number of flaky items, and the flag notes. Versions are
what the judge job probed inside the port image (`stack` in `proof.json`), not what the pack says it tested.

## Adding a proof that takes part

- List the stack in `proof.json`: `{ "id": "fastify", "version": "5.x", "probe": "<shell command that prints the version>" }`.
- A fully locked port needs the lockfile switch for fresh runs: see `ARG RWA_FRESH` in
  `examples/api-spring-to-nestjs/rig/Dockerfile.new`. A port that installs from ranges needs nothing.
- Your rig's `build-new` honours `$DOCKER_BUILD_FLAGS` (the contract in [API proofs](api-proofs.md)).

## Limits, stated plainly

- The sweep reads issue comments through the GitHub API once a week: a maintainer answer counts from the next sweep.
- A flaky item is flagged from the entries in the ledger. Fewer than two entries cannot show flakiness.
- A failing `fresh` run never blocks a release; a failing `repro` run demotes the pack, so it does not ship.
