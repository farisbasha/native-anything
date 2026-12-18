# Pre-registration: laravel-to-axum

Written before any port file and committed on its own. No port code exists yet.

## Application

- Repository: https://github.com/f1amy/laravel-realworld-example-app
- Commit: c14fb8370b71a42a3a74b8ea936a1f96b2af9d69 (the commit `packs/laravel-to-express` proves)
- Licence: MIT, `LICENSE` at that commit ("Copyright (c) 2021 f1amy")
- What it is and who uses it: a RealWorld (Conduit) backend on Laravel 9 (PHP 8.1, Eloquent, form requests, API
  resources, a hand-written JWT guard), 99 stars and 118 forks; its value here is that a verified port of it already
  exists (Express), so a Rust port of the same original is comparable with it
- Size: 19 routes (`routes/api.php`), plus mail and webhook side effects and soft-deleted comments added by the proof
  folder's fixture patch `laravel-patches/0001-side-effects.patch`, and the tie-break of `0002-stable-order.patch`
  (both copied unchanged from `examples/api-laravel-express`)
- Candidates you looked at and why you did not use them: the owner asked for more migrations to Rust reusing the
  originals the repository already proves; this is the Laravel one, so the corpus, rig, patches and sinks are shared
  instead of new and unproven

## Proof kind and setup

- Kind: api (`harness/contrib/pack-api.md`)
- Setup: the rig of `examples/api-laravel-express` unchanged in substance: the patched original built from its pin
  (PHP 8.1 built-in server, `APP_ENV=production`, `QUEUE_CONNECTION=sync`, `migrate:fresh` on every start), one
  PostgreSQL 17 with a database per side, an SMTP sink and an HTTP sink for mail and webhooks; the port is Rust (Axum
  0.8, Tokio, `sqlx-core` with `sqlx-postgres`, no `rsa` in `Cargo.lock`) built in Docker; hosted GitHub runner. The
  MySQL variant of the Express proof is not part of this proof.

## What will be compared

The corpus of `examples/api-laravel-express`: the RealWorld Bruno collection plus its 11 `fx-*` requests, imported
unchanged with `examples/adapters/config-requests`, the generated probes, its six logical tables (passwords compared
as bcrypt cost), the mail and webhook sinks, and the access matrix with isolated write trials.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| R1 | Register, login, current user, update user | Bruno `auth/*`, `fx-register-*` | Laravel's validator messages, bcrypt hashes, the hand-written JWT |
| R2 | Articles: create, read, update, delete, list, feed, pagination | Bruno `articles/*`, `feed/*`, `pagination/*`, `fx-carol-publishes` | slugs, tags, `latest()` ordering, limit and offset validation, the webhook |
| R3 | Favorites, follows, profiles | Bruno `favorites/*`, `profiles/*`, `fx-dave-follows-*`, `fx-dave-unfollows-carol` | `following` and `favorited` only for a signed-in viewer, the follow mail once |
| R4 | Comments, soft delete | Bruno `comments/*`, `fx-dave-comments`, `fx-carol-comments-own`, `fx-dave-deletes-comment` | soft-deleted rows stay in the table, no mail for one's own comment |
| R5 | Errors: signed out, bad token, wrong method, unknown route, invalid bodies | Bruno `errors-*`, probes | `{"message": ...}` bodies, 401, 403, 404, 405 and 422 |
| R6 | Side effects | the SMTP and HTTP sinks | mails and webhook calls with the same content |
| R7 | Database and access matrix | six logical tables; GET endpoints and isolated writes by a second user | rows written, no door opened |

## Pass criteria

- Every item of the report passes with the project's default thresholds (`failOn: any`) and the comparison options of
  the laravel-to-express config (its default `Accept` header and sink settings).
- Two waivers, inherited verbatim from the laravel-to-express config and no other: `json-only` (the two
  `fx-no-accept-header-*` requests) and `no-duplicate-titles` (`errors-articles/20-delete-slug2`, a cascade).
- The noise floor (one extra run of the original) is measured and reported as it is.
- At least 12 planted defects with the shared runner (`scripts/api-proof/mutants.mjs`), each caught or missed with a
  reason written before the run.
- A hosted run on a GitHub runner, and the ledger run from `main` only when every item passes.

## Not compared

- The original on MySQL (the Express proof's second config); only PostgreSQL.
- Content negotiation without `Accept: application/json` beyond the two waived requests; rate-limit headers (the rig
  raises the limit); CORS.
- Load, latency and concurrency (the corpus is sequential).

## Amendments
