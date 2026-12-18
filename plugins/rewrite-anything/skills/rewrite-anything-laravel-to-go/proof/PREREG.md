# Pre-registration: laravel-to-go

Written before any port file and committed on its own. No port code exists yet.

## Application

- Repository: https://github.com/f1amy/laravel-realworld-example-app
- Commit: c14fb8370b71a42a3a74b8ea936a1f96b2af9d69 (the commit `packs/laravel-to-express` and `packs/laravel-to-axum`
  prove)
- Licence: MIT, `LICENSE` at that commit ("Copyright (c) 2021 f1amy")
- What it is and who uses it: a RealWorld (Conduit) backend on Laravel 9 (PHP 8.1, Eloquent, form requests, API
  resources, a hand-written JWT guard), 99 stars and 118 forks; two ports of it (Express, Axum) are already proven, so
  a Go port of the same original is directly comparable with them
- Size: 19 routes (`routes/api.php`), plus mail and webhook side effects and soft-deleted comments added by the proof
  folder's fixture patch `laravel-patches/0001-side-effects.patch`, and the tie-break of `0002-stable-order.patch`
  (both copied unchanged from `examples/api-laravel-to-axum`)
- Candidates you looked at and why you did not use them: the owner asked for more popular migrations reusing the
  originals the repository already proves; PHP to Go is a common move, and this is the proven Laravel original, so the
  corpus, rig, patches and sinks are shared instead of new and unproven

## Proof kind and setup

- Kind: api (`harness/contrib/pack-api.md`)
- Setup: the rig of `examples/api-laravel-to-axum` unchanged in substance: the patched original built from its pin
  (PHP 8.1 built-in server, `APP_ENV=production`, `QUEUE_CONNECTION=sync`, `migrate:fresh` on every start), one
  PostgreSQL 17 with a database per side, an SMTP sink and an HTTP sink for mail and webhooks; hosted GitHub runner.
  The MySQL variant of the Express proof is not part of this proof.
- The port: Go 1.26, standard library first. `net/http` with `http.ServeMux` method patterns for dispatch, behind one
  front handler that keeps a route table, because Laravel's `RouteCollection` answers before any controller (trailing
  slashes, OPTIONS, 405 with its own method list) and `ServeMux` would answer those itself (301 for unclean paths, its
  own 405 text). `database/sql` with the `pgx/v5` stdlib driver and hand-written SQL taken from the original's
  statement log; not sqlc, because Eloquent builds two statements at run time (the dirty-column `UPDATE` and a variable
  `IN` list) that a generator of fixed queries cannot express. `golang.org/x/crypto/bcrypt`, `net/smtp`, the
  `net/http` client for the webhook, `golang.org/x/text/unicode/norm` for `Str::slug`. No web framework and no ORM.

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
| R6 | Behaviour headers of every answer | all of the above | `HandleCors`' `Vary`, Symfony's `Cache-Control: no-cache, private`, `Allow`, the media type and its charset (#502) |
| R7 | Side effects | the SMTP and HTTP sinks | mails and webhook calls with the same content |
| R8 | Database and access matrix | six logical tables; GET endpoints and isolated writes by a second user | rows written, no door opened |

## Pass criteria

- Every item of the report passes with the project's default thresholds (`failOn: any`) and the comparison options of
  the laravel-to-axum config (its default `Accept` header and sink settings).
- Two waivers, inherited verbatim from the laravel-to-axum config and no other: `json-only` (the two
  `fx-no-accept-header-*` requests) and `no-duplicate-titles` (`errors-articles/20-delete-slug2`, a cascade).
- The noise floor (one extra run of the original) is measured and reported as it is.
- At least 12 planted defects with the shared runner (`scripts/api-proof/mutants.mjs`), one at a time, on the final
  port. Planned now, with the prediction (the patch text follows once the port exists, committed before the run):

| Id | Defect a Go port of Laravel makes | Prediction |
|---|---|---|
| `comment-hard-delete` | `DELETE` of the comment row instead of stamping `deleted_at` | caught: database soft-delete retention |
| `comment-delete-any-author` | `CommentPolicy` check left out | caught: access matrix |
| `article-update-without-owner-check` | `ArticlePolicy::update` check left out | caught: access matrix (isolated writes) |
| `mail-to-own-comment` | the author is mailed about their own comment | caught: SMTP sink |
| `follow-mail-every-time` | the follow mail also when the pivot row already exists | caught: SMTP sink (`fx-dave-follows-carol-again`) |
| `webhook-drops-author` | the webhook payload without `author` | caught: HTTP sink |
| `favorited-for-anonymous` | `favorited` as a plain `bool` instead of a pointer with `omitempty` | caught: added field |
| `taglist-nil-slice` | tags collected into a nil slice: `null` instead of `[]` | caught when an article without tags is answered |
| `validation-errors-go-map` | the 422 `errors` object encoded from a Go map (keys sorted) | missed: bodies are compared by key, not key order |
| `json-html-escaped` | `encoding/json` default escaping (`<` for `<`) | missed: bodies are compared parsed |
| `json-charset` | `application/json; charset=utf-8` instead of Laravel's bare `application/json` | caught: content-type parameters |
| `cors-only-on-routes` | `HandleCors` applied inside the routes only, not to the front layer's 404 and 405 | caught: `vary` header |
| `no-symfony-cache-control` | no default `Cache-Control: no-cache, private` | caught: `cache-control` header |
| `bcrypt-min-cost` | `bcrypt.MinCost` (4) instead of Laravel's 10 | caught: bcrypt cost of stored passwords |
| `negative-limit-accepted` | `min:0` dropped from `limit` and `offset` | caught: probes `pagination` |
| `login-failure-401` | wrong credentials answer 401 instead of 422 | caught: status |
| `timestamps-rfc3339` | Carbon dates as `time.RFC3339` (`...:00Z`) instead of six zero fraction digits | caught: timestamp shape |

- A hosted run on a GitHub runner, and the ledger run from `main` only when every item passes.

## Not compared

- The original on MySQL (the Express proof's second config); only PostgreSQL.
- Content negotiation without `Accept: application/json` beyond the two waived requests; rate-limit headers (the rig
  raises the limit).
- CORS requests with an `Origin` header and preflights: the corpus sends none, so only the headers every answer gets
  without them are compared.
- Load, latency and concurrency (the corpus is sequential). Nothing here says Go is faster than Laravel.

## Amendments
