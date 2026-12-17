# Pre-registration: flask-to-axum

Written before any port file and committed on its own. No port code exists yet.

## Application

- Repository: https://github.com/gothinkster/flask-realworld-example-app
- Commit: 4b95fb2227dfeb5dd1a45d89b2bf48630b93fd28 (the commit `packs/flask-to-fastapi` proves)
- Licence: MIT, `LICENSE` at that commit ("Copyright 2017 Mohamed Aziz Knani")
- What it is and who uses it: the RealWorld (Conduit) reference backend for Flask (Flask 2.0, SQLAlchemy 1.3,
  marshmallow 2, webargs 5, flask-jwt-extended 3), 900 stars and 349 forks, archived; its value here is that a
  verified port of it already exists (FastAPI), so a Rust port of the same original is comparable with it
- Size: 19 routes (`@blueprint.route` in `conduit/`)
- Candidates you looked at and why you did not use them: the owner asked for more migrations to Rust reusing the
  originals the repository already proves; this is the Flask one, so the corpus and the rig are shared instead of new
  and unproven

## Proof kind and setup

- Kind: api (`harness/contrib/pack-api.md`)
- Setup: the rig of `examples/api-flask-to-fastapi` unchanged in substance: the original built from its pin with the
  dependency set of `requirements.old.txt`, `ProdConfig`, gunicorn with one worker, its own SQLite file created by
  `db.create_all()`; the port is Rust (Axum 0.8, Tokio, `sqlx-core` with `sqlx-sqlite`) built in Docker, with its own
  SQLite file in the same tables; hosted GitHub runner.
- Database: the brief for this lane says `sqlx-postgres`, but the original as the repository proves it runs on SQLite.
  The port keeps the original's database engine and tables (`stacks/rust` and `packs/spring-to-axum` `build.01`,
  which proved a SQLite original with `sqlx-sqlite`), so both sides are read with the same SQL through `rig/sqlq.py`.
  `sqlx-sqlite` brings no `rsa` either.

## What will be compared

The corpus of `examples/api-flask-to-fastapi`: the RealWorld Bruno collection plus its 59 `flow/` requests, imported
unchanged with `examples/adapters/config-requests`, the generated probes, its six logical tables (passwords compared as
bcrypt cost), and the access matrix of GET endpoints by one extra role.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| R1 | Register, login, current user, update user | Bruno `auth/*`, `flow/01` to `flow/06d` | marshmallow and webargs answers, bcrypt hashes, flask-jwt-extended tokens and `{"msg": ...}` errors |
| R2 | Articles: create, read, update, delete, list, feed, pagination | Bruno `articles/*`, `feed/*`, `pagination/*`, `flow/07` to `flow/13`, `flow/24`, `flow/29` | slugs, tags, ordering, limit and offset, unicode titles |
| R3 | Favorites, follows, profiles | Bruno `favorites/*`, `profiles/*`, `flow/14` to `flow/18`, `flow/25`, `flow/26` | counts, self-follow, unfavorite twice |
| R4 | Comments | Bruno `comments/*`, `flow/19` to `flow/22b` | delete by the author only, delete an article with comments |
| R5 | Errors: signed out, bad token, wrong method, unknown route, trailing slash, invalid bodies, OPTIONS and HEAD | Bruno `errors-*`, `flow/31` to `flow/34`, probes | Werkzeug's HTML pages, 500s where the original crashes |
| R6 | Database and access matrix | six logical tables; GET endpoints by a second user | rows written, no door opened |

## Pass criteria

- Every item of the report passes with the project's default thresholds (`failOn: any`) and the comparison options of
  the flask-to-fastapi config (its normalised headers).
- One waiver, inherited verbatim from the flask-to-fastapi config and no other: `corpus-cascade-both-sides`
  (`errors-articles/20-delete-slug2` deletes a slug the collection never creates; both sides get the same placeholder).
- The noise floor (one extra run of the original) is measured and reported as it is.
- At least 12 planted defects with the shared runner (`scripts/api-proof/mutants.mjs`), each caught or missed with a
  reason written before the run.
- A hosted run on a GitHub runner, and the ledger run from `main` only when every item passes.

## Not compared

- The `Allow` header (Flask sorts it differently; the flask-to-fastapi config does not compare it either).
- CORS headers beyond what the corpus requests, load, latency and concurrency (the corpus is sequential).
- The original on another database: only SQLite, as proven.

## Amendments

- 17 Dec 2026: the rig's database reader `rig/sqlq.py` (copied from the flask-to-fastapi proof) printed SQLite BLOBs as
  Python's `b'...'` repr, so the `bcrypt-cost` treatment of `users.password` could not read the cost and compared
  only the length; the planted defect `bcrypt-cost-10` was missed because of it (hosted run 50087751500). The reader
  now writes BLOBs that are UTF-8 text as text, so the cost is compared as this pre-registration says. Criteria,
  corpus and waiver unchanged; the proof and that defect are rerun.
