# Pre-registration: rails-to-axum

Written before any port file and committed on its own. No port code exists yet.

## Application

- Repository: https://github.com/ruby-china/ruby-china
- Commit: 0bad08a46d205544af189fa53d1b70a2b32a1e20 (the commit `packs/rails-to-express` proves)
- Licence: MIT, `LICENSE` at that commit
- What it is and who uses it: the forum software behind ruby-china.org, Rails 8.0.3 on Ruby 3.4 with Doorkeeper,
  Devise, CanCan abilities, jbuilder views and fragment caching, 3,861 stars and 1,175 forks; its value here is that a
  verified port of its JSON API already exists (Express, 925 of 925), so a Rust port of the same original is
  comparable with it
- Size: the JSON API (`/api/v3/*`, dozens of endpoints) and `POST /oauth/token`; the web pages, uploads and WebSocket
  are not part of the port
- Candidates you looked at and why you did not use them: the owner asked for more migrations to Rust reusing the
  originals the repository already proves; this is the Rails one (the biggest proven corpus), so the corpus, rig,
  seed and fixture patches are shared instead of new and unproven

## Proof kind and setup

- Kind: api (`harness/contrib/pack-api.md`)
- Setup: the rig of `examples/api-rails-to-express` unchanged in substance: the original built from its pin with its
  two fixture patches (`patches/0001-inline-jobs.patch`, `0002-stable-order.patch`, copied unchanged), Puma in
  production mode, PostgreSQL and Redis, the same `rig/seed.sql` on both sides; the port is Rust (Axum 0.8, Tokio,
  `sqlx-core` with `sqlx-postgres`, no `rsa` in `Cargo.lock`) built in Docker, with `RWA_STRICT_ACTIVE_MARK=1` like
  the Express port; hosted GitHub runner.

## What will be compared

The corpus of `examples/api-rails-to-express`: its 277 requests, imported unchanged with
`examples/adapters/config-requests`, the generated probes, its eight logical tables, and the access matrix (anonymous
and a second user) with isolated write trials.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| R1 | OAuth tokens: password, refresh, client checks, lockout | `oauth-token-*`, `oauth-lock-*`, `hello-*` | Doorkeeper's errors, Devise's lockable, expired and revoked tokens |
| R2 | Nodes and topics: lists by type and node, show, create, update, delete, actions | `nodes-*`, `topics-*` | jbuilder key order and omitted keys, fragment caching, abilities, pagination limits |
| R3 | Replies: list, show, create, update, delete | `replies-*`, `topics-replies-*` | soft deletes, counters, Markdown, mentions, notifications |
| R4 | Likes, follows, favorites, blocks | `likes-*`, `topics-follow*`, `topics-favorite*`, `users-follow*`, `users-block*` | duplicate and own-record rules |
| R5 | Users and notifications, devices | `users-*`, `notifications-*`, `devices-*` | email visibility, unread counts, deletes of others' records |
| R6 | Errors: signed out, bad token, unknown records, bad parameters, unknown routes | the corpus and the probes | Rails' 404 pages, `ResourceNotFound`, Doorkeeper's 401, the 400 page |
| R7 | Database and access matrix | eight logical tables; GET endpoints and isolated writes by two roles | rows written, no door opened |

## Pass criteria

- Every item of the report passes with the project's default thresholds (`failOn: any`) and the comparison options of
  the rails-to-express config (its headers and `meta.time` normalisation); no waiver.
- The noise floor (one extra run of the original) is measured and reported as it is.
- At least 12 planted defects with the shared runner (`scripts/api-proof/mutants.mjs`), translated from the 15 of the
  rails-to-express table, each caught or missed with a reason written before the run.
- A hosted run on a GitHub runner, and the ledger run from `main` only when every item passes.

## Not compared

- The web pages, uploads (photos), WebSocket, the search index, Devise mails, push notifications.
- Markdown beyond what the corpus sends (the Express port's documented subset is the reference for what is ported).
- Format suffixes, CORS, `HEAD`, ETag and cache headers; load, latency and concurrency.

## Amendments
