# Example: RealWorld (Conduit), Express 5 to Axum 0.8 (Rust)

A Rust port of an Express backend (Axum, Tokio, sqlx), proven by `rwa prove api` **in this repository's CI on a
GitHub-hosted ubuntu runner**, with nothing run on a maintainer's machine.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Express 5 + Sequelize + Postgres (Node 22) | Axum 0.8 + Tokio + sqlx + Postgres (Rust 1.92), same schema | RESULT_ITEMS | RESULT_FINDINGS | RESULT_NOISE |

The report is [results/proof-report.v0.json](results/proof-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`, the seeded-defect result
[results/mutants.json](results/mutants.json). The hosted runs are named below.

## What is compared

- The corpus of the other Express ports of this original (`api-express-to-fastify`, `-hono`, `-nestjs`): 157 requests
  of the RealWorld conformance collection (Bruno), 30 `flow/` requests, and generated edge probes. On top of it,
  26 `quirks/` requests that reach what an Axum port changes and the shared corpus never sends: a mixed-case path, a
  trailing slash, `PUT /api/articles/feed`, a parameter that cannot be decoded, a `latin1` charset, an empty JSON body,
  text after the JSON, `tagList` as a string and with a number in it, a repeated query key, values of the wrong type
  in `PUT /api/user`, a password that is a number, a favorite and a follow sent twice, `OPTIONS` and `HEAD`.
- Status, content type, `www-authenticate`/`allow`/`location` headers and the normalised JSON body of every response.
- The database after the run, through six logical tables (users, articles, comments, follows, favorites, tags) with
  one SQL per table, the same on both sides because the port creates the original's schema.
- The access matrix: 11 GET endpoints by three roles (anonymous, a second user, as written).

## How the port was made

The original's answers are the specification: 107 of its 419 answers to the shared corpus are 500s whose body is a
JavaScript, Postgres, jsonwebtoken or bcrypt message, so the port reproduces those texts at the same statements. The
HTTP layer is rebuilt as tower layers in Express' order (`port/src/express.rs`): `cors()`, `express.json()` with
V8's JSON.parse messages (`port/src/v8json.rs`, tested against a table Node produced), and Express' case-insensitive
path matching in front of Axum's router. The data layer replaces Sequelize with sqlx runtime queries on the same
tables, sending the SQL of Sequelize's query log where the row order or the error depends on it (`port/src/db.rs`).
Handlers follow the original's statement order (`port/src/handlers.rs`). Where the pack was wrong or silent, and the
rule each case became, is in [PORT-LOG.md](PORT-LOG.md); the rules are in
[packs/express-to-axum](../../packs/express-to-axum).

## Can the proof fail? Seeded defects

`scripts/api-proof/mutants.mjs` planted RESULT_MUTANTS_TOTAL Rust porting mistakes one at a time
([rig/mutants.json](rig/mutants.json)): RESULT_MUTANTS_CAUGHT caught.

RESULT_MUTANTS_TABLE

## The Rust build in CI

`proof.json` names `Cargo.lock` as `buildCache`; `rig/Dockerfile.new` builds the dependencies in their own layer.
RESULT_BUILD_TIMES

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `express-to-axum`; the seeded defects: workflow "API
seeded defects (hosted)", same `pair`. Locally, with Docker:

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-express-to-axum out
node scripts/api-proof/mutants.mjs examples/api-express-to-axum --rwa-args "--noise-runs 0"
cd examples/api-express-to-axum/port && cargo test      # the JavaScript-semantics unit tests (V8 table, jwt, numbers)
```

The original is cloned at run time from its pinned commit (`pins.env`, MIT, never vendored), as is the spec repo.

## Limits

One API shape, JSON only, one database engine on both sides. CORS headers and the format of timestamps are not
compared (two recorded misses of the seeded defects). No side effects were captured (neither backend sends mail or
calls a webhook). The access matrix ran `GET` endpoints only. Not covered: request bodies with `Content-Encoding`,
JSON numbers beyond 2^53 echoed back (the port prints them in exponent form), lone UTF-16 surrogates in strings (the
port stores U+FFFD), query keys given as arrays for `tag` and `author`, and `PUT /api/user` with `id`, `createdAt` or
`updatedAt` keys (the original writes them to the model; the port ignores them). Nothing here says Axum is faster or
better than Express; no load was measured.

The Axum port is MIT licensed like the original (`port/LICENSE-original`, copyright the RealWorld authors).
