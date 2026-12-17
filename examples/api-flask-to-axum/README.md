# Example: RealWorld (Conduit), Flask 2.0 to Axum 0.8 (Rust)

A Rust port (Axum, Tokio, sqlx with SQLite) of the Flask RealWorld backend
[gothinkster/flask-realworld-example-app](https://github.com/gothinkster/flask-realworld-example-app) (MIT, commit
`4b95fb2`, archived), proven by `rwa prove api` **in this repository's CI on a GitHub-hosted ubuntu runner**.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Flask 2.0 + SQLAlchemy 1.3 + marshmallow 2 + SQLite (Python 3.12) | Axum 0.8 + Tokio + sqlx + SQLite (Rust 1.92), same tables | 541 of 541 (verdict `pass`) | 0 / 0 / 0, one inherited waiver | 0 of 518 requests differ between two runs of the original |

The report is [results/proof-report.v0.json](results/proof-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`. They are the artifact of the
ledger run 50100142201 from `main` (ledger entry `flask-to-axum/2026-12-17-50100142201`); the branch run 50094434029
gave the same numbers. Pre-registration, port log and planted defects: [packs/flask-to-axum/proof](../../packs/flask-to-axum/proof).

## What is compared

518 requests per run: the RealWorld conformance collection (157, Bruno), the 59 `flow/` requests of
`examples/api-flask-to-fastapi`, imported with `examples/adapters/config-requests`, and 302 generated probes. With 17
access-matrix rows and 6 database tables (passwords compared as bcrypt cost), 541 items. The same corpus, original and
waiver as the FastAPI port of this original (541 of 541), so the two ports can be read side by side. The one waiver
(`corpus-cascade-both-sides`) covers a collection request that deletes a slug the collection never creates.

## How the port was made

The original's recorded answers (ledger run 49856817020) were the specification and the FastAPI port the map; every
library decision was read in the original's own environment (webargs 5.5.3, marshmallow 2.21, flask-jwt-extended
3.24.1, PyJWT 1.7.1, bcrypt 5) and the SQL in the original's own log. Werkzeug's routing and error pages sit in one
layer in front of the router (`port/src/main.rs`, `port/src/errors.rs`), the body loader keeps webargs' and
marshmallow's decisions (`port/src/marsh.rs`), tokens are checked in PyJWT's order with its texts (`port/src/jwt.rs`),
and the data layer keeps the SQLite tables, statements and quirks of the ORM (`port/src/db.rs`,
`port/src/handlers.rs`). The first local run was 541 of 541; the port log says what that took.

## Can the proof fail? Seeded defects

Sixteen planted Rust porting mistakes, one at a time (hosted runs 50087751500 and 50094439458): 15 caught, including
a missing owner check, a tidier favorite rule, a feed that answers instead of failing, a weaker bcrypt cost and the
`Bearer` scheme accepted. The weaker bcrypt cost was caught only after the rig's database reader was fixed to pass the
hash as text (PREREG amendment 1). One missed: `slug-ascii-only`, because each side's slug is captured from its own
answer. Table and reasons: [packs/flask-to-axum/proof/DEFECTS.md](../../packs/flask-to-axum/proof/DEFECTS.md).

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `flask-to-axum`; planted defects: "API seeded defects
(hosted)", `pair` = `api-flask-to-axum`. Locally, with Docker (bash 4: run it on Linux):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-flask-to-axum out
```

## Limits

One API shape, JSON only, SQLite on both sides, sequential requests, no load. Not compared: the `Allow` header, CORS.
Not reached by the corpus: JSON `NaN` and `Infinity`, non-ASCII email domains, repeated slashes in a path, a slug
that differs between the sides. Nothing
here says Axum is faster or better than Flask.

The Axum port is MIT licensed like the original (`port/LICENSE-original`, "Copyright 2017 Mohamed Aziz Knani").
