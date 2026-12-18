# Pre-registration: django-to-go

Written before any port file exists and committed on its own. After the port starts, sections above "Amendments" stay
as they are; changes go under "Amendments". Cards: `harness/contrib/pack/1-original.md` and
`harness/contrib/pack/2-prereg.md`.

## Application

- Repository: https://github.com/c4ffein/realworld-django-ninja
- Commit: 33b88f12b9d1b67bf26c330d5d293478fc97d797 (the commit `packs/django-to-fastapi`, `django-to-express` and
  `django-to-axum` prove)
- Licence: MIT, `LICENSE` at that commit ("Copyright (c) 2021 RealWorld")
- What it is and who uses it: a RealWorld (Conduit) backend on Django 5.2 with django-ninja and PostgreSQL, the
  sample application the wanted catalogue names for this pair; its value here is that three verified ports of it
  exist (FastAPI, Express, Axum), so a Go port can be read side by side with them and its result means the same thing
- Size: 19 routes (`@router.get/post/put/delete` in `apps/`), plus mail and webhook side effects added by the proof
  folder's `django-patches/0001-side-effects.patch` (the patch of `examples/api-django-to-axum`, unchanged)
- Candidates you looked at and why you did not use them: none other for the first application. A Django REST
  framework original (serializers, viewsets, `APIView` error bodies) would test other rules and is a good second
  application; it would need a new rig, corpus and side-effect fixture, which this original already has proven.

## Proof kind and setup

- Kind: api (`harness/contrib/pack-api.md`)
- Original: the rig of `examples/api-django-to-axum` unchanged in substance: built from its pin with the side-effect
  patch (Python 3.12, the same pinned dependencies), Django's migrations on its own PostgreSQL 17 database, served by
  `runserver`; an SMTP sink and an HTTP sink capture mail and webhooks; a reset empties the tables.
- Port: Go 1.26, built in Docker (`golang:1.26-bookworm`, a static binary on `debian:bookworm-slim`), its own database
  in the same PostgreSQL with Django's DDL created at start.
- Router: the standard library's `net/http` `ServeMux`, with one method-less pattern per Django URL pattern
  (`/api/articles/feed`, `/api/articles/{slug}` ...) and the method dispatched inside the pattern's handler. Why, read
  in the Go 1.26 source (`net/http/server.go`, `findHandler`) before this was written: a method pattern
  (`PUT /api/articles/{slug}`) would take `PUT /api/articles/feed`, where Django resolves the path to the feed pattern
  first and its view answers 405; the mux's own 405 and 404 are plain text (`Error(w, StatusText(...))`,
  `NotFoundHandler`), where Django answers HTML pages; and the mux redirects a path that is not clean (`//`, `.`
  segments) with a 307, where Django answers 404. So the port answers 404, 405 and unclean paths itself and leaves the
  mux only the matching. Gin and the other routers were not taken: they also choose a route by method first, and they
  would add a dependency for what the standard library already gives.
- Data layer: `pgx` v5 (`pgxpool`) with hand-written SQL in one store file. Not GORM: its conventions (timestamps it
  writes itself, `DeletedAt` soft delete, association upserts, a transaction around create) are behaviour Django does
  not have and the port would have to switch off one by one. Not sqlc (the two other Go packs use it): the article
  list adds one filter per query parameter and the user and article updates write only the fields sent, which sqlc's
  static queries express only with workarounds. pgx also exposes the PostgreSQL error code and detail that Django's
  `clean_integrity_error` reads (`Key (email)=...`).
- JSON: `encoding/json`; the request body read as raw bytes and validated by hand with pydantic's messages (pydantic
  does not run in Go). Tokens: `golang-jwt/jwt/v5` (HS256, the Django `SECRET_KEY`), passwords: `crypto/pbkdf2` of the
  standard library (Django's `pbkdf2_sha256`), mail: `net/smtp`, webhooks: `net/http`'s client.
- Runner: a hosted GitHub ubuntu runner (workflow "API proof (hosted)"); nothing is built or run on a maintainer's
  machine.

## What will be compared

The corpus of `examples/api-django-to-axum`, imported and not copied: the RealWorld Bruno collection (read at run time
from its pinned commit) and the 9 `fx-*` side-effect requests of `examples/api-django-to-fastapi` through
`examples/adapters/config-requests`, the generated probes, the six logical tables (users, articles, comments, follows,
favorites, tags), the named checks `sessions` and `users_without_session`, the mail and webhook sinks, and the access
matrix with isolated write trials. Headers: the judge's default list since #502 (every header a client acts on), plus
the names that config lists.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| R1 | Register, login, current user, update user | Bruno `auth/*`, `fx-register-*` | pydantic's messages and validator order, email normalisation, PBKDF2 hashes, a new token and session row per call |
| R2 | Articles: create, read, update, delete, list, feed, pagination | Bruno `articles/*`, `feed/*`, `pagination/*` | slugs recomputed on every save with a random suffix when taken, sorted `tagList`, ordering, `limit` and `offset` with Django's slice rules |
| R3 | Favorites, follows, profiles | Bruno `favorites/*`, `profiles/*`, `fx-dave-follows-*` | the reversed follower table, counts, 403 on self-follow, 409 with a `null` body |
| R4 | Comments, soft delete | Bruno `comments/*`, `fx-dave-comments`, `fx-dave-deletes-comment` | a deleted comment keeps its row; the article author or the comment author may delete |
| R5 | Errors: signed out, bad token, wrong method, unknown route, invalid and missing bodies | Bruno `errors-*`, probes `auth-*`, `body-*`, `field-*`, `media-type-unsupported`, `method-unsupported`, `unknown-route`, `pagination` | Django's HTML 404, 405 and 500 pages, Ninja's 400 and 422 JSON, the 401 for a missing token, the 500 for a bad one |
| R6 | Response headers | every response | the security headers and `Vary: origin` of the middleware on every answer, `Vary: Cookie` on the article list, `Allow` on 405, `text/html; charset=utf-8` on 204 |
| R7 | Side effects | the SMTP and HTTP sinks | the same mails (follow, comment by someone else) and webhook calls (new article) with the same content |
| R8 | Database and access matrix | six logical tables, two named checks; GET endpoints by anonymous, a second user and as written | rows written, soft deletes, sessions, no door opened |

## Pass criteria

- Every item of the report passes with the project's default thresholds (`failOn: any`), with the comparison options
  of the django-to-axum config (its header list, normalisation and sink settings) unchanged; no waiver.
- The noise floor (one extra run of the original) is measured and reported as it is.
- At least 12 planted defects with the shared runner (`scripts/api-proof/mutants.mjs`), each caught or missed with a
  reason. Written now, with the result predicted before any run; more than half are mistakes a Go port makes, not the
  Axum list translated:

| Defect | What it plants | Predicted |
|---|---|---|
| `mux-405-plain-text` | a wrong method answered with `http.Error(w, "Method Not Allowed", 405)`, the mux's own answer, instead of Django's HTML page | caught (`method-unsupported` probes: body and content type) |
| `mux-404-plain-text` | an unknown path answered with `http.NotFound`, instead of Django's HTML 404 page | caught (`unknown-route` probe) |
| `middleware-inside-mux` | the security headers and `Vary: origin` added by a wrapper around each route handler, so the 404 page answered outside the routes has none | caught (`unknown-route` probe, headers) |
| `nil-tag-slice` | an article with no tags answers `"tagList": null` (a nil Go slice) instead of `[]` | caught (`field-missing` probe of `tagList` on POST /api/articles) |
| `rfc3339nano-times` | timestamps written with `time.RFC3339Nano`, which keeps up to nine digits and drops trailing zeros | caught (the judge keeps a timestamp's shape) |
| `json-content-type-gate` | the body is read only with `Content-Type: application/json`, anything else is 415 | caught (`body-wrong-content-type`, `media-type-unsupported` probes) |
| `jwt-error-optional-401` | a bad token on a `pass_even` route answers 401, as a JWT middleware does, instead of reading the request as anonymous | caught (`auth-garbage` probes on GET routes with a token) |
| `jwt-error-required-401` | a bad token on a required route answers the 401 JSON instead of Django's HTML 500 page | caught (`auth-garbage` probes) |
| `byte-length-username` | `max_length` of the username counted with `len()` (bytes) instead of characters | missed: no request sends a username of 31 to 60 characters with non-ASCII letters, so bytes and characters agree |
| `iso-always-millis` | a time is always written with three fraction digits, also when its microsecond is 0 (Django then writes none) | missed: about one timestamp in a million falls on a whole second |
| `follow-direction-reversed` | the follow row is written with the follower in `from_user_id` | caught (follows table, feed) |
| `pbkdf2-600000` | passwords hashed with 600,000 iterations (Django 4.2's count) instead of 1,000,000 | caught (users table compares the hasher and iteration count) |
| `session-not-stored` | a token is issued without its `jwt_ninja_session` row | caught (named check `sessions`, later requests with the token) |
| `comment-hard-delete` | a deleted comment is removed from the table instead of stamped | caught (comments table, `softDelete`) |
| `vary-cookie-dropped` | the article list answers without `Vary: Cookie` | caught (headers of GET /api/articles) |
| `negative-window-clamped` | a negative `limit` or `offset` is clamped to 0 instead of Django's 500 | caught (`pagination` probes) |
| `mail-to-own-comment` | the article author is mailed about their own comment | caught (mail sink) |
| `favorite-twice-200` | favoriting an article twice answers 200 (the original's unlisted 409 is a 500) | missed: no request favorites the same article twice (the Axum table missed it for the same reason) |
| `cors-origin-not-echoed` | `Access-Control-Allow-Origin: *` is not sent for a request with an `Origin` | missed: no request of the corpus sends `Origin` |

- A hosted run on a GitHub runner, and the ledger run from `main` only when every item passes.

## Not compared

- The Django admin, `/docs`, `/openapi.json` and the `/auth/*` session endpoints of jwt-ninja: not in the corpus; the
  port does not serve them.
- CORS requests with an `Origin` and preflights: the corpus sends none.
- Headers the judge leaves out by design (`Date`, `Server`, `Content-Length`, `Connection`).
- Load, latency, memory, start time; concurrent requests (the corpus is sequential).
- Methods other than GET in the access matrix (the shared config's setting).
- The original on another database: PostgreSQL only.

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->
