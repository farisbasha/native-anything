# Pre-registration: django-to-axum

Written before any port file and committed on its own. No port code exists yet.

## Application

- Repository: https://github.com/c4ffein/realworld-django-ninja
- Commit: 33b88f12b9d1b67bf26c330d5d293478fc97d797 (the commit `packs/django-to-fastapi` and `packs/django-to-express` prove)
- Licence: MIT, `LICENSE` at that commit ("Copyright (c) 2021 RealWorld")
- What it is and who uses it: a RealWorld (Conduit) backend on Django 5.2 with django-ninja and PostgreSQL, maintained
  (last push 20 Nov 2026), 23 stars and 22 forks; its value here is that two verified ports of it already exist
  (FastAPI and Express), so a Rust port can be read side by side with them
- Size: 19 routes (`@router.get/post/put/delete` in `apps/`), plus mail and webhook side effects added by the proof
  folder's `django-patches/0001-side-effects.patch`
- Candidates you looked at and why you did not use them: the owner asked for Django to Axum after Express and Spring;
  this original is the one the repository already proves for Django, which keeps the corpus, rig and side-effect sinks
  shared instead of new and unproven

## Proof kind and setup

- Kind: api (`harness/contrib/pack-api.md`)
- Setup: the rig of `examples/api-django-to-fastapi` unchanged in substance (the original built from its pin with the
  side-effect patch, its own PostgreSQL, Django's migrations; an SMTP sink and an HTTP sink capture mail and
  webhooks); the port is Rust (Axum 0.8, Tokio, sqlx-core with sqlx-postgres) built in Docker; hosted GitHub runner

## What will be compared

The corpus of `examples/api-django-to-fastapi`, imported unchanged with `examples/adapters/config-requests` (the
RealWorld Bruno collection plus its 9 `fx-*` side-effect requests), the generated probes, its six logical tables and
named checks, the mail and webhook sinks, and the access matrix.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| R1 | Register, login, current user, update user | Bruno `auth/*`, `fx-register-*` | Ninja's validation answers, PBKDF2 hashes, JWT and session behaviour |
| R2 | Articles: create, read, update, delete, list, feed, pagination | Bruno `articles/*`, `feed/*`, `pagination/*` | slugs with a random suffix, tag handling, ordering, limit and offset |
| R3 | Favorites, follows, profiles | Bruno `favorites/*`, `profiles/*`, `fx-dave-follows-*` | the reversed follower table, counts |
| R4 | Comments, soft delete | Bruno `comments/*`, `fx-dave-comments`, `fx-dave-deletes-comment` | soft-deleted rows stay in the table |
| R5 | Errors: signed out, bad token, wrong method, unknown route, invalid bodies | Bruno `errors-*`, probes | Django's HTML pages and Ninja's JSON errors, 404 and 405 |
| R6 | Side effects | the SMTP and HTTP sinks | mails and webhook calls with the same content |
| R7 | Database and access matrix | six logical tables, named checks; GET endpoints by three roles | rows written, no door opened |

## Pass criteria

- Every item of the report passes with the project's default thresholds (`failOn: any`), with the comparison options
  of the django-to-fastapi config (its header list and sink settings); no waiver.
- The noise floor (one extra run of the original) is measured and reported as it is.
- At least 12 planted defects with the shared runner (`scripts/api-proof/mutants.mjs`), each caught or missed with a
  reason written before the run.
- A hosted run on a GitHub runner, and the ledger run from `main` only when every item passes.

## Not compared

- The Django admin, `/docs`, `/openapi.json`, the `/auth/*` session endpoints and CORS (not in the corpus; the
  FastAPI port does not serve them either).
- Load, latency and concurrency (the corpus is sequential).
- The original on another database: only PostgreSQL.

## Amendments

