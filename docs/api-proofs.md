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
pull request's code, judge job runs only the base commit and treats the port as an opaque thing to run). The
privileged publish step (ledger and attestation) is `.github/workflows/prove-publish.yml`; see
[the proof ledger](proof-ledger.md).

## What makes a pack `verified`

The status ladder ([STYLE](packs/STYLE.md)) is computed from the [proof ledger](proof-ledger.md), not typed in the pack.
For an API pack the ledger entry comes from this workflow:

1. A maintainer runs the workflow with `pair: <id>` (optionally `port_ref`, `pr`, `kind`), `fail_on: any`, and
   `judge_ref` left at the default (the dispatched branch must be `main`: the judge commit must be on `main`).
2. When it finishes, **Proof ledger (publish)** validates the report as data, attests it and appends
   `proofs/<pack>/<date>-<run>/` to the `proofs` branch. The pack is `verified` from then on (if its structural checks pass).
3. Committing the report to `results/` is still how a showcase run is shown in the README and the docs site, but it
   does not decide the status and the pack needs no edit.

The judge job also writes `proof-meta.json` next to the report (`scripts/api-proof/meta.mjs`): pack, kind, judge
commit, the port's git tree, and the stack versions actually used in the port image. A proof lists its stack in
`proof.json`:

```json
"stack": [{ "id": "fastify", "version": "5.x", "probe": "node -p \"require('fastify/package.json').version\"" }]
```

`probe` is a shell command run inside the port image; its output is recorded as the version used.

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
