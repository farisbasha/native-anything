# Pre-registration: express-to-go

Write this file before any port file exists and commit it on its own: `rwa pack done express-to-go` checks that its commit
comes before the first port commit. After the port starts, never edit a section above "Amendments": add an amendment
instead. Cards: `harness/contrib/pack/1-original.md` and `harness/contrib/pack/2-prereg.md`.

## Application

<!-- The original application, as it is upstream. Keep every line. -->

- Repository: https://github.com/TonyMckes/conduit-realworld-example-app (the `backend/` folder)
- Commit: 5e127d8569b300e0a21dc2c20ea680da4967b1aa
- Licence: MIT, `LICENSE` at the repository root at that commit ("MIT License, Copyright (c) 2021 RealWorld")
- What it is and who uses it: the RealWorld (Conduit) backend on Express 5, Sequelize 6 and Postgres; 126 stars and 312 forks
  on 17 Dec 2026. It is already the original of `express-to-fastify`, `express-to-hono` and `express-to-nestjs`, so the Go
  port is judged on the same original and the same requests as those three.
- Size: 19 endpoints (users, current user, articles with feed, tag, author and favourited filters, favourites, comments,
  profiles with follow, tags) plus the catch-all 404.
- Candidates you looked at and why you did not use them: the Gin RealWorld app in `examples/api-realworld` (it is Go
  already); a new Express application (the brief asks for the corpus the express-to-* packs share, so the original stays this one).

## Proof kind and setup

- Kind: api (card `harness/contrib/pack-api.md`).
- Setup: the original is built from the pinned commit in a container (`examples/api-express-to-go/rig/Dockerfile.old`),
  each side with its own Postgres 17 from a clean reset; Sequelize creates the schema at start (`sync({ alter: true })`),
  no seed. The port is Go: standard library `net/http`, pgx (v5) on Postgres, sqlc for the fixed queries, `log/slog`. The
  port creates the schema Sequelize creates (taken from `pg_dump -s` of the original's database), so the logical tables are
  read with one SQL per table on both sides. No clock or random seed: timestamps and ids are masked by the comparator.
- Corpus: the RealWorld conformance collection (Bruno, at the spec commit in `pins.env`) and the 30 `flow/` requests of
  `examples/api-express-to-fastify`, imported unchanged through `examples/adapters/config-requests`; generated probes;
  pair-specific requests may be added in this proof's own config (listed in an amendment when they are).

## What will be compared

<!-- One row per request group (api) or per state (web, app). At least three rows. Errors, empty lists and signed-out
states count: they are where ports differ. -->

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| users | register, login, current user, update user | collection `auth/*`, `errors-auth/*`, `flow/01` to `flow/06` | bcrypt, JWT, the original's 422/404 texts and its 500 on `PUT /api/user` without a password |
| articles | create, read, update, delete, list with tag/author/favourited filters, pagination | collection `articles/*`, `pagination/*`, `flow/07` to `flow/13` | Sequelize's `findAndCountAll` counts joined tag rows; `limit` defaults to 3; `offset` is multiplied by `limit` |
| feed | feed of followed authors, empty feed | collection `feed/*`, `flow/18` | `IN (NULL)` for no followed author; signed-in only |
| favourites | favourite, unfavourite, counts | collection `favorites/*`, `flow/14` | favourite state and counts in every article answer |
| comments | create, list, delete by author and by another user | collection `comments/*`, `flow/19` to `flow/22` | 403 texts; a non-numeric comment id is a Postgres error answered as 500 |
| profiles | get, follow, unfollow, unknown user | collection `profiles/*`, `feed/04`, `feed/12` | `followersCount` the original adds |
| tags | all tags, empty list | collection `tags/*` | tags created only when longer than 2 characters |
| errors and probes | no or garbage token, wrong scheme, empty, `null` and bad JSON bodies, wrong content type, wrong types, unknown ids, unknown routes, wrong methods | generated probes | the JavaScript and Postgres error messages the original returns as 500 bodies, Express's HTML 404 |
| signed out | every GET by an anonymous caller and by a second user | access matrix | no new open door |
| database | users, articles, comments, follows, favorites, tags | six logical tables after the run | rows stored, not only answers |

## Pass criteria

<!-- Fixed now, before any result. The project's default thresholds, never wider ones. -->

- Every item of the report passes at the default comparator settings (`failOn: any`): no high, medium or low finding.
- One waiver only, the one every express-to-* proof carries and no other: `corpus-cascade-both-sides` (a request whose
  variable was never captured on either side because the original fails earlier in the collection; it excuses a missing
  variable on both sides, never a difference between them). No other waiver, no normalisation added for this port.
- Noise floor: 0 requests differ between two runs of the original.
- At least 12 planted defects (`examples/api-express-to-go/rig/mutants.json`), each run on its own with
  `scripts/api-proof/mutants.mjs`; a clean baseline first; every miss written down with its reason in `proof/DEFECTS.md`.
- The hosted run (`API proof (hosted)`) gives the same verdict as the local one.

## Not compared

- Load, latency and concurrency (requests are sent one at a time).
- Headers outside the comparator's list (`content-type`, `www-authenticate`, `allow`, `location`), unless an amendment adds
  them: `X-Powered-By`, `ETag` and conditional GETs are not compared.
- The JSON key order inside a body (bodies are compared parsed) and the exact timestamp and id values (masked).
- Request bodies over 100 kB, compressed request bodies, and charsets other than UTF-8.
- The frontend of the repository and the production static file serving (`NODE_ENV=production`).

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->

- 17 Dec, amendment 1: added this pair's own requests to `examples/api-express-to-go/express-vs-go.api.json`: 54
  `edge/` requests (wrong JSON types on register, login and update, string and mixed `tagList`, filter combinations,
  `limit` and `offset` forms, comment ids that are not integers, case and trailing slash in paths, a malformed `%`
  escape, charsets, token shapes, HEAD, an email change) and 5 `cors/` requests; the compared headers now include
  `vary` and the `access-control-*` headers. Why: the shared corpus does not reach these branches of the original's
  code. Nothing was removed and no criterion changed; the shared corpus is unchanged.
- 17 Dec, amendment 2: added `edge/55` (four articles by one author) and `edge/56`, `edge/57` (that author's list with
  no `limit`, and with `offset=1`). Why: the seeded defect `pagination-default-limit` showed that no request of the
  corpus lists more than three articles without a `limit` (port log entry 11), so the default of 3 was unchecked.
  Nothing was removed and no criterion changed.
