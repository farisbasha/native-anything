# Example: RealWorld (Conduit), Express 5 to Hono 4

A Hono port of an Express backend, checked by `rwa parity api` on a Linux Docker host and reproduced in this repository's
CI: a maintainer-dispatched "API proof (hosted)" run from `main` with `pair: express-to-hono`
([run 49692088669](https://github.com/farisbasha/rewrite-anything/actions/runs/49692088669)) wrote a passing, attested entry
to the [proof ledger](../../docs/proof-ledger.md) (`rwa ledger pull && rwa ledger show express-to-hono`,
`rwa ledger verify --attest`). The table below is the committed local run.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Express 5 + Sequelize + Postgres | Hono 4 (`@hono/node-server`) + the same Sequelize models + Postgres | 436 of 436 (verdict `pass`) | 0 / 0 / 0 (the corpus waiver is carried over) | 0 of 419 requests differ between two runs of the original |

The report is [results/parity-report.v0.json](results/parity-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`.

## What is compared

Same corpus and database mapping as [api-express-to-fastify](../api-express-to-fastify/README.md): 157 requests of the
RealWorld conformance collection (Bruno), 30 `flow/` requests, 232 generated edge probes (419 requests per run), six
logical database tables, and an access matrix of 11 GET endpoints by three roles. Both sides run their own Postgres.

## How the port was made

The data layer stayed: models, helpers and config are the original's, unchanged. The HTTP layer was rewritten for Hono
(`port/index.js`, `port/controllers/`, `port/middleware/`). It was written starting from the Express to Fastify port,
so the content-type, error, 404, CORS, body-limit and query-parser traps were handled before the first run, which
passed at once. That says the corpus is no harder on Hono than on Fastify; it does not say the port is complete.

## Limits

- Routes in Hono are case-sensitive; Express's are not. The port does not reproduce that and the corpus never requests a
  path in another case, so the report cannot see it (see `packs/express-to-hono/mappings/behaviour-to-keep.md`).
- One API shape, JSON only, one database engine on both sides, GET-only access matrix, no side effects captured.
- Run on one Linux host with Docker (Node 22.12 for `rwa`); not yet reproduced in this repository's hosted workflow.
- Host ports differ from the Fastify rig (18391 and 18392) so two proofs can run on one machine.
- Nothing here says Hono is better or worse than Express.

## Reproduce

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-express-to-hono out
```

The original and the spec repo are cloned at run time from their pinned commits (`pins.env`), never vendored. The port is
MIT licensed like the original (`port/LICENSE-original`); the models, helpers and config are the original's files.
