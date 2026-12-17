# Example: RealWorld (Conduit), Django Ninja to Axum 0.8 (Rust)

A Rust port (Axum, Tokio, sqlx with PostgreSQL) of the Django Ninja RealWorld backend
[c4ffein/realworld-django-ninja](https://github.com/c4ffein/realworld-django-ninja) (MIT, commit `33b88f1`, with the
proof folder's mail and webhook fixture), proven by `rwa prove api` **in this repository's CI on a GitHub-hosted
ubuntu runner**.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Django 5.2 + django-ninja 1.4 + PostgreSQL (Python 3.12) | Axum 0.8 + Tokio + sqlx + PostgreSQL (Rust 1.92), same schema | 454 of 454 (verdict `pass`) | 0 / 0 / 0, no waiver | 0 of 401 requests differ between two runs of the original |

The report is [results/proof-report.v0.json](results/proof-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`. Hosted run 50033763689 produced
them. Pre-registration, port log and planted defects: [packs/django-to-axum/proof](../../packs/django-to-axum/proof).

## What is compared

401 requests per run: the RealWorld conformance collection (157, Bruno), the 9 `fx-*` side-effect requests of
`examples/api-django-to-fastapi`, imported with `examples/adapters/config-requests`, and 235 generated probes. With 46
access-matrix rows (with isolated write trials) and 7 database items (six logical tables and the named checks
`sessions` and `users_without_session`), 454 items. The side-effect sinks saw 12 mails and 16 webhook calls on each
side, the same. No waiver.

## How the port was made

The FastAPI port of the same original (`examples/api-django-to-fastapi`, 454 of 454) was the map, and the original's
recorded answers the specification: its 35 distinct error answers (pydantic messages, Django's HTML 404, 405 and 500
pages) are written literally (`port/src/ninja.rs`, `port/src/errors.rs`). Django's URL resolution and error handlers
are rebuilt around the router (`port/src/main.rs`); the data layer keeps Django's schema, its reversed follower table
and its missing transactions (`port/src/db.rs`, `port/src/handlers.rs`); passwords are Django's PBKDF2 and tokens
jwt-ninja's with their session rows (`port/src/auth.rs`); mail and webhooks go out inside the request
(`port/src/effects.rs`). The original also ran locally (Python 3.12 from `uv`), so every rule could be checked against
it. The first local run was 454 of 454; the port log says what that took.

## Can the proof fail? Seeded defects

Fifteen planted Rust porting mistakes, one at a time (hosted run 50038549563): 14 caught, including a missing mail,
an extra mail, a hard delete of a soft-deleted comment, a weaker password hash and a lost session row. One missed:
`favorite-twice-200`, because no request favorites the same article twice. Table and reasons:
[packs/django-to-axum/proof/DEFECTS.md](../../packs/django-to-axum/proof/DEFECTS.md).

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `django-to-axum`; planted defects: "API seeded defects
(hosted)", `pair` = `api-django-to-axum`. Locally, with Docker (bash 4: run it on Linux):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-django-to-axum out
```

## Limits

One API shape, JSON only, PostgreSQL on both sides, sequential requests, no load. Not compared: the Django admin,
`/docs`, `/openapi.json`, the `/auth/*` session endpoints, CORS. Not reached by the corpus: favoriting an article twice, pydantic's union errors for a
wrong-typed field in `PUT /api/user`, JSON `NaN` and `Infinity`. Nothing here says Axum is faster or better than
Django.

The Axum port is MIT licensed like the original (`port/LICENSE-original`, "Copyright (c) 2021 RealWorld").
