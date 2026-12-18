# API proofs on hosted runners

A backend pair is "proven" when someone else can run the same proof from the same commit and get the same
report. This page describes how a proof is reproduced in this repository's CI on GitHub-hosted ubuntu runners
(Docker is available there), and how to add one.

Nothing runs on a maintainer's machine, and nothing here needs a macOS runner or a device: a proof is two
containers (the original, the port), their databases, and `rwa prove api`.

## What you need on your machine

| Tool | Why |
|---|---|
| Node 20 or newer | builds and runs `rwa`; `scripts/api-proof/run.sh` reads `proof.json` with `node -e`. A Docker-only box has none: see the next section |
| git | the rig clones the original at its pinned commit |
| curl | the rig waits for each side to answer |
| Docker (a running daemon) | both sides and their databases run in containers; no Docker, no local run |
| bash | the proof scripts start with `#!/bin/bash`; the Express proof rigs and everything `rwa new proof` writes work with the stock macOS bash 3.2. The other rigs (`api-flask-to-fastapi`, `api-spring-to-nestjs`, `api-realworld`) still use bash 4 arrays: on a Mac run them on Linux or put a newer bash first in `PATH` and start them with `bash scripts/api-proof/run.sh ...` |

A Linux box with Docker is the easiest place. You do not need a macOS runner, a device or any secret.

### A box with Docker but no Node

Node runs `rwa` (and reads `proof.json`); everything the proof starts is a container. On a Docker-only Linux box install
Node 22 without root, into your home folder, and check the download against the published hash:

```bash
V=v22.24.0; A=$(uname -m | sed 's/x86_64/x64/;s/aarch64/arm64/')
curl -fsSLO "https://nodejs.org/dist/$V/node-$V-linux-$A.tar.xz"
curl -fsSL "https://nodejs.org/dist/$V/SHASUMS256.txt" | grep "node-$V-linux-$A.tar.xz" | sha256sum -c -
tar -xJf "node-$V-linux-$A.tar.xz" -C "$HOME" && export PATH="$HOME/node-$V-linux-$A/bin:$PATH"
node -v   # v22.24.0
```

Add the `export PATH=...` line to your shell profile to keep it. On a Mac use the installer from nodejs.org or `nvm`.
A first run needs about 4 GB of free disk (two images, the databases and the original's clone). When you are done on a
shared machine, remove only your own images and containers (`docker rmi <prefix>-old <prefix>-new`, the prefix is in
`proof.json`); do not run `docker builder prune` or `docker system prune` there. A first run on a cold 4-core box took
about six minutes (fetch, two image builds, three corpus passes); a warm one takes about two.

## A proof is a folder

`examples/api-<from>-to-<to>/` (the name is a convention; any `examples/*/proof.json` is picked up):

```text
proof.json          the contract below
pins.env            repositories and commit SHAs of the original and of the corpus source (never vendored)
rig/rig.sh          fetch, build-old, build-new, up, reset, logs, down   (and the Dockerfiles it uses)
rig/mutants.json    optional: the patch table of the seeded-defect check (below); needs `rig.sh restart new`
<name>.api.json     the proof config: corpus, probes, roles, the logical DB mapping for both sides
port/               the port's source: code, small, MIT or compatible, no build outputs
results/            the committed report of a green run: proof-report.v0.json, findings.json, report.html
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
A folder with a seeded-defect table also implements `restart new` (restart only the port, from the image the last
`build-new` made; the original and the databases keep running). The Next.js rigs read `RWA_RIG_PREFIX` (container names),
`RWA_RIG_PORT_OLD` / `RWA_RIG_PORT_NEW` (the config's `baseUrl` reads the same two variables) and
`RWA_RIG_OLD_IMAGE` / `RWA_RIG_NEW_IMAGE`, so two proofs, or a proof and something else, can share a box.

## Can the proof fail? Seeded defects

`scripts/api-proof/mutants.mjs <proof-dir>` plants one defect at a time in a copy of `port/`, rebuilds the port,
restarts it, runs `rwa prove api` and records whether a finding (not waived, not noise, not a cascade) shows up. It
first runs the unmodified port (the baseline must have no finding), and at the end rebuilds the untouched port. The
defects are `rig/mutants.json` (schema `rewrite-anything/seeded-defect-patches@0`): per defect an `id`, a `file` below
`port/src/` (or below the table's `root`, for example `"."` for a PHP port), the `old` text (must occur exactly once) and the `new` text, a one-line `defect`, and `expectedCaught`
(`false` needs a `missReason`). The result is `results/mutants.json` (`rewrite-anything/seeded-defects@0`).
A patch that does not apply or a port that does not build is an error (exit 1), never a miss; a result that differs
from `expectedCaught` exits 2. `--only id,id` runs some, `--rwa-args "--noise-runs 0"` passes flags on to
`rwa prove api` (say which you used next to the result), `--list` prints the table. Add a defect for another target by
translating the same idea into its code; `test/api-mutants-table.test.ts` checks every table applies to its port.

## Reproduce it yourself

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-express-to-fastify out      # report, findings, board, logs in ./out
```

Extra arguments go to `rwa prove api`, for example `--no-probes --noise-runs 0` for a fast loop while fixing.

## The hosted workflow

`.github/workflows/api-proof.yml`, started by hand (Actions tab, "API proof (hosted)", `pair` = an id or `all`), by a
pull request that touches the workflow, the API engine or one of the three first showcase folders, or by the
`run-proof` label (next section). Three jobs:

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

### A slow build: `buildCache`

A port with a compiled build (Rust, for example) names a lock file in `proof.json`: `"buildCache": "Cargo.lock"`
(a path under `portDir`). The hosted run then caches the port's Docker build layers under the hash of that file (exact key only: a changed lock file builds
cold, because the layers of an older lock made the build slower than a cold one):
`build-port` restores them (it never saves, because it builds code from `port_ref`), and a separate `port-cache` job
builds the dispatched commit's own port and saves them. `port-cache` runs on the default branch only (other branches restore its cache) and is skipped when
`port_ref` or `judge_ref` names another ref and for the fresh re-proof, so a pull request can never write a cache that a later run restores. With
`buildCache`, `rig.sh build-new` must build with `docker buildx build --load` (the cache import needs a BuildKit
container builder), and `Dockerfile.new` should copy the manifest and the lock file before the sources, so the
dependency layer depends on them alone. The measured times of each proof are in its README.

## Who runs the hosted proof

| You are | How you get a hosted run |
|---|---|
| An outside contributor (a fork) | You cannot start workflows. Run the proof on your own machine first (it is the same script), commit the report, and write "please run the hosted proof" in your pull request. A maintainer reads your `rig/` and `port/` and adds the label **`run-proof`** to the pull request. |
| A maintainer or a contributor with write access | Actions tab, "API proof (hosted)", **Run workflow**, `pair` = your folder name (for example `api-express-to-hono`), `port_ref` = your branch. Rebase your branch on `main` first: a branch cut before the workflow got its current shape can end in `startup_failure` after two seconds with no log. |

What the label does (`.github/workflows/proof-request.yml`, started through `proof-request-record.yml`, see
[the recorder split](ci.md#pull-request-workflows-the-recorder-split)): it first checks through the API that the label is
on the pull request and that the person who added it has write, maintain or admin access (a `triage` label is not
enough), and removes the label. Then, for every `examples/api-*/` folder the pull request touches,
it runs the hosted proof pinned to the head commit the label was added to, with a read-only token and no secrets.
If the folder already exists on `main`, `main` judges it (its config, rig and pins) and only the port comes from the
pull request. If the folder is new in the pull request, its own rig judges it: that is a preview, which is why a
maintainer reads `rig/` and the Dockerfiles before labelling. The workflow comments the result on the pull request,
removes the label (new commits need a new look), and never writes the proof ledger. A preview never makes a pack
`verified`: after the merge a maintainer runs the proof from `main` (next section).

For a pull request from a first-time contributor's fork, GitHub also holds the run that the label starts ("Proof request
(record)", event `pull_request`, shown as "action required"): a maintainer presses "Approve and run" on it (pull request, Checks, or
the Actions tab) after adding the label; the proof starts when that run has finished. The label stays until then. Verified on a real fork pull request.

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

A proof of another application of a pack (not its first one) names it in `proof.json`: `"app": "<slug>"` (a lower-case
slug), next to `"pack"`, in its own folder (`examples/api-<pack>-<slug>/`). The judge job copies it into `proof-meta.json`,
and the ledger then counts the pack as [proven on more than one application](proof-ledger.md#more-than-one-application).
Its notes go in `packs/<pack>/proof/<slug>/` (PREREG.md, PORT-LOG.md, DEFECTS.md), and `rwa pack done` counts its
`port/` as port code.

`proof-meta.json` also records the original from `pins.env` (`OLD_REPO` and the full `OLD_SHA`), as `original` in the ledger entry: it
is what an application alias is checked against ([proof-ledger.md](proof-ledger.md#application-aliases)).

A run that is not green (the port still differs) is still worth committing as an `experimental` pack with its
honest report; the README of the proof says so in its first line.

## Add another pair

Eight commands from nothing to a pull request (replace `express-to-hono` with your pair). You need the prerequisites
above and a checkout with `npm ci && npm run build`.

```bash
npm run rwa -- new pack express-to-hono --mode api --maintainer <your-github-handle>   # 1. the pack (knowledge)
npm run rwa -- new proof express-to-hono                                               # 2. examples/api-express-to-hono/ (the proof folder)
# 3. write the port in examples/api-express-to-hono/port/ (see below)
scripts/api-proof/run.sh examples/api-express-to-hono out                              # 4. the proof, locally: report, board, logs in ./out
# 5. fill the pack (SKILL.md, mappings, checklists, proof/README.md), see WRITING-A-PACK
npm run rwa -- report validate out/proof-report.v0.json                                # 6. the report is valid schema v0
npm run rwa -- pack ready express-to-hono                                              # 7. everything else a pull request needs
node scripts/api-proof/check.mjs examples/api-express-to-hono                          # 8. the proof folder follows the contract
```

`npm run rwa -- <args>` runs the CLI you just built (`node dist/src/cli.js <args>`); it works in bash and zsh. Prefer a
plain `rwa`? Run `npm link` once in the checkout, then `rwa <args>` works from any folder (`npx rwa <args>` also finds it).
Do not put the command in a variable (`RWA="node dist/src/cli.js"; $RWA ...`): zsh, the macOS default, does not split it.

What each step does and what to know:

1. **The pack.** [WRITING-A-PACK](packs/WRITING-A-PACK.md). The gold pack for backends is `packs/express-to-fastify`.
   The scaffold already lists the `prove api` command and says "an Express".
2. **The proof folder.** `rwa new proof <pack-id>` copies the gold folder `examples/api-express-to-fastify/` (not its port,
   not its results) and rewrites what must be unique: the container prefix (`rwa-<initials>-`, a digit is added when it is
   taken), the network, the image names, the config file name (`<from>-vs-<to>.api.json`), `proof.json`, and the two host
   ports (a pair that no folder in `examples/` uses and that is free on this machine now). `--from <folder>` copies another
   proof folder instead; then every container name, network and host port of that folder (its databases too) gets one of
   the new proof's own, and what belongs to its port stays behind (`planted/`, `planted-bugs.api.json`, `DEFECTS.md`). Then edit by hand what the generator cannot know: `pins.env` and `rig/Dockerfile.old` (they build
   the original at a pinned commit; the gold folder's original is the RealWorld Express app), the target framework entry in
   `proof.json` `stack`, and `rig/Dockerfile.new` if the target is not plain Node (next paragraph). Keep the contract commands of `rig.sh`.

   **A target with a build step.** `rig/Dockerfile.new` may build the port: a `tsc` run (TypeScript, NestJS), `go build`,
   `mvn package` all belong in that Dockerfile, not in `port/`. "No build outputs" applies to the repository: `port/` keeps
   source only (no `dist/`, no `node_modules`), and the image compiles it. For TypeScript, `rwa new proof <pack-id> --lang ts`
   writes a two-stage `Dockerfile.new` (install, `npx tsc -p tsconfig.json`, copy `dist/` and the production
   `node_modules`, start `dist/index.js`; change the last line if your entry point is `dist/main.js`). Your `port/` then needs a
   `package.json`, a `tsconfig.json` and `src/`. In a hosted run for a folder that is already on `main`, the
   Dockerfile comes from `main` (see "Who runs the hosted proof"); for a new folder the maintainer reads yours first.
   `port/README.md` is a note the scaffold leaves for you: keep it as the port's README or delete it, nothing checks it.

3. **The port.** Keep what the corpus cannot tell apart (models, helpers) and rewrite the layer the pair is about.
   Source only: no `node_modules`, no build outputs. The original's licence goes next to it as `port/LICENSE-original`.
4. **The run.** Extra arguments go to `rwa prove api`: `--no-probes --noise-runs 0` is a fast loop while fixing. A first
   run takes two to six minutes (fetch, two image builds, three corpus passes; the long end is a cold 4-core box). It must reach the `failOn` of `proof.json`.
5. **The pack.** Every command your skill runs goes under `commands` in `pack.yaml`. After a green run copy
   `out/proof-report.v0.json`, `out/report.html` and `out/findings.json` to `examples/api-<id>/results/` and set
   `proof.report` and `proof.board` in `pack.yaml` (the scaffold has them commented out). Numbers in the READMEs come from
   that report and nowhere else. The generated `README.md` of the proof folder is a template with `TODO(proof)` lines:
   replace each one or delete it.
6. **`rwa report validate`** checks a report against `proof-report.v0.json`; `pack check` validates the linked report too.
7. **`rwa pack ready <pack-id>`** prints one list: the checker result, **stale generated files** (CI fails when
   `rwa agents sync` was not run and its output committed), the proof folder contract, the report link, the changelog
   fragment, and what to run before you push. Fix every red line.
8. **The contract check** (`scripts/api-proof/check.mjs`, also run in CI) fails when a `proof.json` is malformed, a file it
   names is missing, `pins.env` lacks a full 40-character SHA, or `rig.sh` does not implement `fetch`, `build-old`,
   `build-new`, `up`, `reset`, `logs` and `down`.

Then open the pull request with the pack template (`?template=pack.md`) and ask for the hosted proof (see "Who runs the
hosted proof"). A local run and a hosted run produce the same report.

Licences: the original and the port must be permissive (MIT, Apache-2.0, BSD). A corpus or spec with no clear licence is
cloned at run time from its pinned commit and never copied into the repository.

The copied config carries the corpus waiver `corpus-cascade-both-sides`. Keep it when the original is the same RealWorld
app (the corpus then behaves the same way); delete it and say so in the proof README when it is not.
