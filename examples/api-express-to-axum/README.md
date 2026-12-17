# Example: RealWorld (Conduit): Express to Axum

A Axum port of an Express backend, checked with `rwa prove api`. Pack: [packs/express-to-axum](../../packs/express-to-axum).

Status: **not run yet.** TODO(proof): replace this paragraph with the numbers of your first run and say where it ran
(your machine, or the hosted workflow). Never write a number that is not in `results/proof-report.v0.json`.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| TODO(proof): the original and its stack | TODO(proof): the port and its stack | TODO(proof) | TODO(proof) | TODO(proof) |

## What is compared

Keep this section if you kept the RealWorld corpus and probes of the folder this one was generated from
(examples/api-express-to-fastify): requests of the RealWorld conformance collection, hand-written `flow/` requests, generated edge
probes, six database tables through one SQL per table per side, and the access matrix. Change it if you changed the config.

## How the port was made

TODO(proof): what you kept (models, config), what you rewrote (the HTTP layer), and what the first run found and how
you fixed it. A short list of known differences the corpus cannot see belongs here too.

## Reproduce it

Needs Docker, Node 20 or newer, git, curl and bash (see [docs/api-proofs.md](../../docs/api-proofs.md)).

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-express-to-axum out     # report, findings, board, logs in ./out
```

Fast loop while fixing: add `--no-probes --noise-runs 0`. Containers, network and images are named `rwa-ea-*`
and the host ports are 18241 (original) and 18242 (port).
For the hosted run, ask a maintainer to add the `run-proof` label to your pull request.

When the run is green: copy `out/proof-report.v0.json`, `out/report.html` and `out/findings.json` into `results/`,
set `proof.report` and `proof.board` in `packs/express-to-axum/pack.yaml`, and run `rwa report validate` on the report.

## Limits and licences

The corpus waiver `corpus-cascade-both-sides` in the config is copied from examples/api-express-to-fastify: keep it only if the original
is the same RealWorld app, and say so here. TODO(proof): list the other waivers and the behaviour the corpus cannot see.
Licences: the original and the port must be permissive (MIT, Apache-2.0, BSD). `port/LICENSE-original` keeps the
original's notice.
