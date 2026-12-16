# Example: RealWorld (Conduit), Express 5 to Fastify 5

A Fastify port of an Express backend, proven by `rwa parity api` **in this repository's CI on a GitHub-hosted
ubuntu runner**, with nothing run on a maintainer's machine.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Express 5 + Sequelize + Postgres | Fastify 5 + the same Sequelize models + Postgres | 436 of 436 (verdict `pass`) | 0 / 0 / 0 (22 waived, see below) | 0 of 419 requests differ between two runs of the original |

The report is [results/parity-report.v0.json](results/parity-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`. The CI run that produced them
is named in [packs/express-to-fastify/pack.yaml](../../packs/express-to-fastify/pack.yaml) (`proof.ci_run`).

## What is compared

- 157 requests of the RealWorld conformance collection (Bruno), 30 `flow/` requests written for this proof
  (register, login, update, article create/read/update/delete with tags, favorite, follow, feed, comments, errors),
  and 232 generated edge probes (missing or garbage auth, empty, null and wrongly typed fields, unknown ids,
  pagination extremes, wrong methods, no content type): 419 requests per run. With the 6 database tables and 11
  access-matrix endpoints that makes the 436 items of the report.
- Status, content type, `www-authenticate`/`allow`/`location` headers and the normalised JSON body of every response.
- The database after the run, through six logical tables (users, articles, comments, follows, favorites, tags),
  one SQL per table per side. Both sides run their own Postgres from a clean reset.
- The access matrix: 11 GET endpoints by three roles (anonymous, a second user, as written).

## How the port was made (and what the run found)

The data layer stayed: the models, helpers and config are the original's, unchanged. The HTTP layer was rewritten for
Fastify (`port/index.js`, `port/controllers/`, `port/middleware/`). The first hosted run scored 357 of 385 items with
6 low findings, all the same cause: Fastify's built-in `text/plain` parser gave handlers a string where Express left
`req.body` undefined, so the error text of a request sent without a JSON content type differed. Removing Fastify's
default parsers and adding the Express-shaped ones fixed it; the second run passed. The behaviours the port keeps on
purpose are listed in
[packs/express-to-fastify/mappings/behaviour-to-keep.md](../../packs/express-to-fastify/mappings/behaviour-to-keep.md).

### The waiver

The proof config carries one waiver, `corpus-cascade-both-sides`: 22 requests of the conformance collection use an
article slug or a comment id that the original never produces (it answers `500 tagList is not iterable` to an article
sent without `tagList`, which the collection does). Those requests are sent to both sides with the placeholder and both
answer alike; the `flow/` requests cover the same endpoints with a body the original accepts. The waiver is in the
report. It excuses a variable missing on both sides only; a difference between the sides is never waived.

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `express-to-fastify` (or `all`). Locally, with Docker:

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-express-to-fastify out        # report, board, exchanges, both sides' logs in ./out
```

The original is cloned at run time from its pinned commit (`pins.env`, MIT, never vendored), as is the spec repo
(the collection has no clear licence, so it is only read at run time). Design of the workflow and the contract of a
proof folder: [docs/api-proofs.md](../../docs/api-proofs.md).

## Limits

One API shape, JSON only, one database engine on both sides. No side effects were captured (neither backend sends mail
or calls a webhook). The access matrix ran `GET` endpoints only. The probes are generic, not a test plan. The port
keeps the original's ORM; a port that also changes the data layer needs the logical mapping to do more work and a
second proof. Nothing here says Fastify is better or worse than Express.

The Fastify port is MIT licensed like the original (`port/LICENSE-original`, copyright the RealWorld authors); the
models, helpers and config are the original's files.
