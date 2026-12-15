# API proofs on hosted runners

A backend pair is "proven" when someone else can run the same proof from the same commit and get the same
report. This page describes how a proof is reproduced in this repository's CI on GitHub-hosted ubuntu runners
(Docker is available there), and how to add one.

Nothing runs on a maintainer's machine, and nothing here needs a macOS runner or a device: a proof is two
containers (the original, the port), their databases, and `rwa parity api`.

## A proof is a folder

`examples/api-<from>-to-<to>/` (the name is a convention; any `examples/*/proof.json` is picked up):

```text
proof.json          the contract below
pins.env            repositories and commit SHAs of the original and of the corpus source (never vendored)
rig/rig.sh          fetch, build-old, build-new, up, reset, logs, down   (and the Dockerfiles it uses)
<name>.api.json     the parity config: corpus, probes, roles, the logical DB mapping for both sides
port/               the port's source: code, small, MIT or compatible, no build outputs
results/            the committed report of a green run: parity-report.v0.json, findings.json, report.html
README.md           what it is, the numbers, how to reproduce, limits
```

`proof.json`:

```json
{
  "schema": 0,
  "id": "express-to-fastify",
  "title": "RealWorld (Conduit): Express 5 to Fastify 5",
  "pack": "express-to-fastify",
  "config": "express-vs-fastify.api.json",
  "newImage": "rwa-ef-new",
  "portDir": "port",
  "outDir": "results",
  "failOn": "any"
}
```

`failOn` is what the hosted run must reach for the job to be green: `any` (a clean pass, what `verified` needs),
`high` (no high finding), `none` (report only; use it while a port is still being fixed).

`rig/rig.sh` is the only place that knows how the two sides are built and started. Its commands:
`fetch` (clone the pinned original and verify the SHA), `build-old`, `build-new [port-dir]`, `up`, `reset old|new`
(fresh database, service ready; the config's `reset` commands call it), `logs <dir>`, `down`. It must be
runnable by anyone with Docker; it must not touch anything outside its own containers and `work/`.

## Reproduce it yourself

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-express-to-fastify out      # report, findings, board, logs in ./out
```

Extra arguments go to `rwa parity api`, for example `--no-probes --noise-runs 0` for a fast loop while fixing.

## The hosted workflow

`.github/workflows/api-proof.yml`, started by hand (Actions tab, "API proof (hosted)", `pair` = an id or `all`) or
by a pull request that touches a proof folder, the workflow or the API engine. Three jobs:

| job | token | runs | output |
|---|---|---|---|
| `plan` | read | `scripts/api-proof/plan.mjs`: lists every `examples/*/proof.json` | the matrix |
| `build-port` | none (`permissions: {}`) | builds the port image from **`port_ref`** with the Dockerfile of **`judge_ref`**, then stops | one image tarball |
| `judge` | read | checks out **`judge_ref`**, builds `rwa`, builds the original from its pinned commit, loads the port image, runs the proof, validates the report, writes the summary, compares with the committed report | the board, the report, both sides' logs, as an artifact |

`port_ref` and `judge_ref` default to the dispatched ref. Set `judge_ref: main` and `port_ref: <a pull request>`
to judge a contributed port with the project's own config, rig and pins: the contributor's branch can change the
port, never how the port is judged. This is the shape the community review asks for (section 5.1: build job runs the
pull request's code, judge job runs only the base commit and treats the port as an opaque thing to run). What is
still missing is the privileged publish step (ledger and attestation) and the required-check wiring, which need
the repository rulesets; until then a maintainer reads the run and copies the report into `results/`.

## What makes a pack `verified`

The status ladder (`docs/packs/STYLE.md`) asks for a passing report and a CI run that reproduced it. For an API
pack, both come from this workflow:

1. Run the workflow with `pair: <id>`, `fail_on: any`. It must finish green.
2. Download the artifact, copy `parity-report.v0.json`, `findings.json` and `report.html` to the proof's `results/`.
3. In `packs/<id>/pack.yaml`: `proof.report`, `proof.board`, `proof.reproduced_in_ci: true`,
   `proof.ci_run: <URL of the run>`. `scripts/check-proofs.mjs` (tier 2) then asks GitHub whether that run is green.
4. Open the pull request with `status: verified`; `rwa pack check --strict` demotes it if any rung is missing.

A run that is not green (the port still differs) is still worth committing as an `experimental` pack with its
honest report; the README of the proof says so in its first line.

## Add another pair

1. `node dist/src/cli.js new pack <from>-to-<to> --mode api --maintainer <you>`, then fill the pack
   ([WRITING-A-PACK](packs/WRITING-A-PACK.md)).
2. Copy the closest `examples/api-*/` folder, change `pins.env`, the Dockerfiles, the DB mapping in the config and
   `proof.json`. Keep the contract commands of `rig.sh`; use your own container and network names (prefix them
   with a short id) so two proofs can never collide.
3. Run `scripts/api-proof/run.sh` on any Docker host, or open a pull request and let the workflow do it.
4. Licences: the original and the port must be permissive (MIT, Apache-2.0, BSD). A corpus or spec with no
   clear licence is cloned at run time from its pinned commit and never copied into the repository.

`node scripts/api-proof/check.mjs` (run in CI) fails when a `proof.json` is malformed, a file it names is missing,
`pins.env` lacks a pin, or `rig.sh` does not implement the commands above.
