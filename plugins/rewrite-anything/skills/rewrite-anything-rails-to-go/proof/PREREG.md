# Pre-registration: rails-to-go

Written before any port file and committed on its own. No port code exists yet.

## Application

- Repository: https://github.com/ruby-china/ruby-china
- Commit: 0bad08a46d205544af189fa53d1b70a2b32a1e20 (the commit `packs/rails-to-express` and `packs/rails-to-axum`
  prove)
- Licence: MIT, `LICENSE` at that commit
- What it is and who uses it: the forum software behind ruby-china.org, Rails 8.0.3 on Ruby 3.4 with Doorkeeper,
  Devise, CanCan abilities, jbuilder views and fragment caching, 3,861 stars and 1,175 forks; two ports of its JSON
  API (Express and Axum) are already proven, so a Go port of the same original is directly comparable with them
- Size: the JSON API (`/api/v3/*`, dozens of endpoints) and `POST /oauth/token`; the web pages, uploads and WebSocket
  are not part of the port
- Candidates you looked at and why you did not use them: the owner asked for more popular migrations reusing the
  originals the repository already proves; Ruby to Go is a common move for a Rails API, and this is the proven Rails
  original with the biggest corpus, so the corpus, rig, seed and fixture patches are shared instead of new and
  unproven

## Proof kind and setup

- Kind: api (`harness/contrib/pack-api.md`)
- Setup: the rig of `examples/api-rails-to-axum` unchanged in substance: the original built from its pin with its
  two fixture patches (`patches/0001-inline-jobs.patch`, `0002-stable-order.patch`, copied unchanged), Puma in
  production mode, PostgreSQL 17 and Redis, the same `rig/seed.sql` on both sides, the port restarted on every reset
  (its fragment cache lives in process memory, as the original's lives in the Redis the reset empties).
- The port: Go 1.26, standard library first. `net/http` with one front handler that walks the original's route table
  itself, because Rails answers before any controller in four ways (the 404 page for an action the controller lacks,
  `ResourceNotFound` from the `/api/v3/*path` catch-all, an empty 404 for a single-segment path of the web app, the web
  app's catch-all) and `http.ServeMux` would answer those itself (301 for unclean paths, its own 404 and 405 texts).
  The `pgx/v5` native interface (`pgxpool`) with hand-written SQL in the order the callbacks run, because the views read
  `select *` rows by column name and the native interface keeps each column's PostgreSQL type (integer arrays,
  timestamps) and binds Go slices to array parameters; no ORM and no web framework. `golang.org/x/crypto/bcrypt` for Devise's password with its pepper. The Markdown subset with hand-written
  scanners where the Express port's patterns use a backreference or lookaround, which Go's RE2 does not have.
- Runner: a hosted GitHub ubuntu runner (workflow "API proof (hosted)"); nothing is built or run on a maintainer's
  machine.

## What will be compared

The corpus of `examples/api-rails-to-express`, imported and not copied: its requests through
`examples/adapters/config-requests`, the generated probes, its eight logical tables, and the access matrix (anonymous
and a second user) with isolated write trials. Headers: the judge's default list since #502 (every header a client acts
on, the cookies by name and attributes).

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| R1 | OAuth tokens: password, refresh, client checks, lockout | `oauth-token-*`, `oauth-lock-*`, `hello-*` | Doorkeeper's errors and `no-store`, Devise's lockable, expired and revoked tokens, the session cookie the password grant writes |
| R2 | Nodes and topics: lists by type and node, show, create, update, delete, actions | `nodes-*`, `topics-*` | jbuilder keys and omitted keys, fragment caching, abilities, pagination limits |
| R3 | Replies: list, show, create, update, delete | `replies-*`, `topics-replies-*` | soft deletes, counters, Markdown, mentions, notifications |
| R4 | Likes, follows, favorites, blocks | `likes-*`, `topics-follow*`, `topics-favorite*`, `users-follow*`, `users-block*` | duplicate and own-record rules |
| R5 | Users and notifications, devices | `users-*`, `notifications-*`, `devices-*` | email visibility, unread counts, deletes of others' records |
| R6 | Errors: signed out, bad token, unknown records, bad parameters, unknown routes, wrong methods, bad bodies | the corpus and the probes | Rails' 404 pages, `ResourceNotFound`, Doorkeeper's 401, the 400 page, the web app's catch-all 404 |
| R7 | Behaviour headers of every answer | all of the above | Rails' default headers, Rack::ETag's `Cache-Control`, `Vary: Accept` and rack-cors' `Vary: Origin`, the media type and charset, the `_homeland_session` and `user_id` cookies |
| R8 | Database and access matrix | eight logical tables; GET endpoints and isolated writes by two roles | rows written, no door opened |

## Pass criteria

- Every item of the report passes with the project's default thresholds (`failOn: any`) and the comparison options of
  the rails-to-axum config (its `Accept` header, `meta.time` normalisation, logical tables and role); `waivers: []`.
- The noise floor (one extra run of the original) is measured and reported as it is.
- At least 12 planted defects with the shared runner (`scripts/api-proof/mutants.mjs`), one at a time, on the final
  port. Planned now, with the prediction (the patch text follows once the port exists, committed before the run). The
  first twelve translate the rails-to-axum table into Go; the last six are mistakes a Go port makes:

| Id | Defect | Prediction |
|---|---|---|
| `topic-delete-no-owner-check` | the `destroy` ability check left out of topic delete | caught: replies and topics tables, access matrix |
| `reply-hard-delete` | a deleted reply removed from the table instead of stamped | caught: soft-delete retention of `replies` |
| `json-time-without-milliseconds` | JSON times without their three fraction digits | caught: every timestamp value |
| `like-own-topic-allowed` | a user may like their own topic or reply | caught: `actions` table |
| `access-denied-as-404` | `AccessDenied` answered as 404 `ResourceNotFound` | caught: status of the 403 requests |
| `topic-node-name-missing` | the topic view without `node_name` | caught: omitted field |
| `last-reply-login-omitempty` | `last_reply_user_login` written through `omitempty`, so a topic without replies omits it instead of `null` | caught: omitted field |
| `recent-topics-oldest-first` | `type=recent` ordered `id asc` | caught: topic list order |
| `ban-without-ability` | the `ban` ability check left out | caught: access matrix |
| `offset-off-by-one` | the topic list skips one row more than `offset` | caught: list contents |
| `email-always-visible` | every user's e-mail shown, not only to its owner or when public | caught: `user.email` values |
| `popular-includes-five-likes` | `type=popular` takes `likes_count >= 5` instead of `> 5` | missed: no topic of the seed or corpus has exactly five likes (missed the same way by both earlier ports) |
| `liked-ids-nil-slice` | `user_liked_reply_ids` collected into a nil slice: `null` instead of `[]` for a reader without likes | caught: value type |
| `api-404-plain-text` | an unknown `/api/v3/...` path answered with `http.NotFound` (`404 page not found`, text) instead of `ResourceNotFound` JSON | caught: body and media type of the unknown-route probes |
| `times-rfc3339nano` | JSON times written with `time.RFC3339Nano` (up to nine digits, trailing zeros dropped) | caught: timestamp values |
| `views-go-map-key-order` | the topic view built in a Go map, so its keys are sorted | missed: the judge compares bodies by key, not by key order |
| `password-grant-no-session-cookie` | the password grant without the `_homeland_session` cookie | caught: `set-cookie` of the token requests |
| `rendered-without-vary-accept` | `Vary: Accept` not added to rendered answers | caught: `vary` header |

- A hosted run on a GitHub runner, and the ledger run from `main` only when every item passes.

## Not compared

- The web pages, uploads (photos), WebSocket, the search index, Devise mails, push notifications.
- Markdown beyond what the corpus sends (the subset of the Express port of this original is the reference for what is
  ported).
- Format suffixes, CORS requests with an `Origin` and preflights, `HEAD`, ETag; load, latency and concurrency (the
  corpus is sequential). Nothing here says Go is faster or better than Rails.

## Amendments
