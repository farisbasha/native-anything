# Example: RealWorld (Conduit), Express 5 to NestJS 11

A NestJS port of an Express backend, checked with `rwa prove api`. Pack: [packs/express-to-nestjs](../../packs/express-to-nestjs).

Status: **one local run on a Linux machine with Docker, green; no hosted run yet.** The pack stays `experimental` until a
maintainer runs the hosted proof (`pair: express-to-nestjs`) and the ledger records it.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Express 5 + Sequelize 6 + Postgres 17 | NestJS 11 (Express adapter) + the same Sequelize models + Postgres 17 | 436 of 436 (verdict `pass`) | 0 / 0 / 0 (22 waived, see below) | 0 of 419 requests differ between two runs of the original |

The report is [results/proof-report.v0.json](results/proof-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`.

## What is compared

Kept from the folder this one was generated from (examples/api-express-to-fastify): 157 requests of the RealWorld
conformance collection (Bruno), 30 hand-written `flow/` requests, 232 generated edge probes (419 requests per run), six
database tables through one SQL per table per side, and the access matrix of 11 GET endpoints by three roles.
Status, content type, a few headers and the normalised JSON body of every response are compared.

## How the port was made

The data layer stayed: `port/src/legacy/` holds the original's models, helpers and config, byte for byte. The HTTP layer
was rewritten for NestJS: `main.ts` (body parser, CORS, prefix, filter), a middleware for `express.json()`, a guard for
the token check, an exception filter for the error mapping and one controller plus provider per route group. The
providers keep the original handler code and take the whole request, so that the text of a `TypeError` caused by a
missing body stays the same (see `handlers.03` in the pack). The first run passed; nothing had to be fixed after it, so
the proof has not yet shown a trap that I did not already know from the pack's mappings. That is a limit of this corpus,
not a claim that the port is complete.

### The waiver

The config carries one waiver, `corpus-cascade-both-sides`, copied from the Fastify proof and valid here because the
original is the same RealWorld app: 22 requests of the conformance collection use a slug or a comment id that the original
never produces (it answers `500 tagList is not iterable` to an article sent without `tagList`). Both sides answer alike.
The waiver excuses a variable missing on both sides only.

## Reproduce it

Needs Docker, Node 20 or newer, git, curl and bash (see [docs/api-proofs.md](../../docs/api-proofs.md)).

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-express-to-nestjs out     # report, findings, board, logs in ./out
```

Fast loop while fixing: add `--no-probes --noise-runs 0`. Containers, network and images are named `rwa-en-*`
and the host ports are 18211 (original) and 18212 (port). A first run took about six minutes on a 4-core machine, most of
it building the two images.
For the hosted run, ask a maintainer to add the `run-proof` label to your pull request.

## Limits and licences

Not covered: validation pipes and DTO classes (the port validates like the original, by hand), the Fastify adapter of
Nest, load, streaming, uploads, side effects (neither backend sends mail or calls a webhook). One API shape, JSON only, one
database engine on both sides. The port keeps the original's ORM. Nothing here says NestJS is better or worse than Express.

The original and the port are MIT (`port/LICENSE-original`, copyright the RealWorld authors); the models, helpers and config
are the original's files.


