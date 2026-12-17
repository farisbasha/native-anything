# Example: RealWorld (Conduit), Laravel 9 to Axum 0.8 (Rust)

A Rust port (Axum, Tokio, sqlx with PostgreSQL) of the Laravel RealWorld backend
[f1amy/laravel-realworld-example-app](https://github.com/f1amy/laravel-realworld-example-app) (MIT, commit `c14fb83`,
with the proof folder's mail, webhook, soft-delete and stable-order fixture patches), proven by `rwa prove api` **in
this repository's CI on a GitHub-hosted ubuntu runner**.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Laravel 9.17 + PHP 8.1 + PostgreSQL 17 | Axum 0.8 + Tokio + sqlx + PostgreSQL (Rust 1.92), same schema | 455 of 455 (verdict `pass`) | 0 / 0 / 0, two inherited waivers | 0 of 403 requests differ between two runs of the original |

The report is [results/proof-report.v0.json](results/proof-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`. They are the artifact of the
ledger run 50150352733 from `main` (ledger entry `laravel-to-axum/2026-12-17-50150352733`); the branch run 50095376966
gave the same numbers. Pre-registration, port log and planted defects: [packs/laravel-to-axum/proof](../../packs/laravel-to-axum/proof).

## What is compared

403 requests per run: the RealWorld conformance collection (157, Bruno), the 11 `fx-*` side-effect requests of
`examples/api-laravel-express`, imported with `examples/adapters/config-requests`, and 235 generated probes. With 46
access-matrix rows (isolated write trials) and 6 database tables, 455 items. The sinks captured 16 mails and webhook
calls on each side, the same. The same corpus, patches and waivers as the Express port of this original (455 of 455).

## How the port was made

The original's recorded answers (ledger run 49856817020) were the specification and the Express port the map; every
validator and middleware decision was read in Laravel 9.17's vendor folder, and the SQL in PostgreSQL's statement log
of the original running locally on PHP 8.1. The input and validator (`port/src/input.rs`, `port/src/validate.rs`,
`port/src/php.rs`), the JWT guard (`port/src/jwt.rs`), the routing and exception handler (`port/src/main.rs`,
`port/src/errors.rs`), the data layer (`port/src/db.rs`, `port/src/handlers.rs`) and the listeners
(`port/src/effects.rs`) each follow the original. The first local run was 455 of 455; the port log says what that took.

## Can the proof fail? Seeded defects

Sixteen planted Rust porting mistakes, one at a time (hosted run 50100200630): all 16 caught, including two missing
policy checks, a hard delete of a soft-deleted comment, a missing mail, an extra mail, a mail on every follow, a
webhook without its slug, `favorited` and `following` shown to anonymous readers, and a weaker bcrypt cost. Table:
[packs/laravel-to-axum/proof/DEFECTS.md](../../packs/laravel-to-axum/proof/DEFECTS.md).

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `laravel-to-axum`; planted defects: "API seeded defects
(hosted)", `pair` = `api-laravel-to-axum`. Locally, with Docker (bash 4: run it on Linux):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-laravel-to-axum out
```

## Limits

One API shape, JSON only, PostgreSQL on both sides, sequential requests, no load. Not compared: requests without
`Accept: application/json` (waived), the MySQL variant, rate limits. Nothing here says Axum is faster or better than
Laravel.

The Axum port is MIT licensed like the original (`port/LICENSE-original`, "Copyright (c) 2021 f1amy").
