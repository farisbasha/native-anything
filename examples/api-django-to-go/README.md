# Example: RealWorld (Conduit), Django Ninja to Go (net/http, pgx)

A Go port (the standard library's `net/http`, pgx on PostgreSQL, golang-jwt) of the Django Ninja RealWorld backend
[c4ffein/realworld-django-ninja](https://github.com/c4ffein/realworld-django-ninja) (MIT, commit `33b88f1`, with the
proof folder's mail and webhook fixture), proven by `rwa prove api` **in this repository's CI on a GitHub-hosted
ubuntu runner**.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Django 5.2 + django-ninja 1.4 + PostgreSQL (Python 3.12) | Go 1.26 `net/http` + pgx 5.13 + golang-jwt 5.4 + PostgreSQL, same schema | 470 of 470 (verdict `pass`) | 0 / 0 / 0, no waiver | 0 of 417 requests differ between two runs of the original |

Hosted run [50421048354](https://github.com/farisbasha/rewrite-anything/actions/runs/50421048354) (branch run, judge
and port commit 23e88162). The report is [results/proof-report.v0.json](results/proof-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`. Pre-registration, port log and
planted defects: [packs/django-to-go/proof](../../packs/django-to-go/proof).

## What is compared

The corpus of `examples/api-django-to-axum`, imported and not copied: the RealWorld conformance collection (Bruno,
read at run time from its pinned commit) and the 9 `fx-*` side-effect requests of `examples/api-django-to-fastapi`
through `examples/adapters/config-requests` (166 requests), plus 251 generated probes; six logical tables and two named
checks (`sessions`, `users_without_session`); the mail and webhook sinks (31 captured on each side, the same); an access
matrix of 46 rows by three roles. Every header a client acts on is compared (the judge's default list since #502).

## How the port was made

- **Router: the standard library's `ServeMux`**, used only to match. Django resolves the decoded path to one URL
  pattern and its view then answers 405; a method pattern (`PUT /api/articles/{slug}`) would take
  `PUT /api/articles/feed`, and the mux's own 404, 405 and 307 for an unclean path are not Django's. So each Django
  pattern is registered without a method and dispatches the method itself, and a resolver in front of the mux answers
  Django's HTML 404 page (`port/src/django.go`, rules `routing.01` to `routing.03`). Gin and other routers were not
  taken: they also choose a route by method first and add a dependency for what the standard library gives.
- **Django's middleware** (`SecurityMiddleware`, `XFrameOptionsMiddleware`, django-cors-headers, `SessionMiddleware`'s
  `Vary: Cookie` on the article list) as one `func(http.Handler) http.Handler` outside the resolver, so the 404, 405 and
  500 pages get the headers too (`headers.*`).
- **Data layer: pgx** (`pgxpool`) with hand-written SQL on Django's own tables (`port/src/store.go`): no ORM to switch
  off, the PostgreSQL error detail that Django's `clean_integrity_error` reads, and the original's missing transactions,
  tag creation before the article's transaction and collector deletes written out (`data.*`). Not GORM (its own
  timestamps, soft delete and association writes), not sqlc (the list filters and partial updates are dynamic).
- **pydantic in Go**: the body read as JSON whatever the content type, each schema's validator order and pydantic's
  messages written out, lengths in characters, an ordered `errors` object (`port/src/ninja.go`, `ninja.*`).
- **Auth**: Django's `pbkdf2_sha256` with `crypto/pbkdf2`, jwt-ninja's session row per token and HS256 tokens with
  golang-jwt, `TokenAuth`'s 401, 500 and anonymous outcomes (`port/src/auth.go`, `auth.*`).
- **Side effects**: `net/smtp` and `net/http` inside the request after the write, a failure is Django's 500 page
  (`port/src/effects.go`, `effects.*`).

The first judged run matched, and so did the full run with probes and the noise floor (PORT-LOG entries 4 and 5).

## Can the proof fail? Planted defects

Hosted run [50412981853](https://github.com/farisbasha/rewrite-anything/actions/runs/50412981853) (workflow "API seeded
defects (hosted)", `--noise-runs 0` per defect, probes on): the unmodified port first (no finding), then one planted
defect at a time from [rig/mutants.json](rig/mutants.json). **15 of 19 caught**, every result as the pre-registration
predicted: the stdlib's plain-text 404 and 405, middleware inside the mux, a nil tag slice, `RFC3339Nano` times, a
content-type gate, JWT 401s, a reversed follow, 600,000 PBKDF2 iterations, a missing session row, a hard delete, a
dropped `Vary: Cookie`, clamped pagination and a mail to the author of their own comment. Missed, with the reason
written before the run: long non-ASCII usernames, a timestamp on a whole second, favoriting twice and CORS with an
`Origin` (no request of the corpus reaches them). Table: [packs/django-to-go/proof/DEFECTS.md](../../packs/django-to-go/proof/DEFECTS.md),
result `results/mutants.json`.

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `django-to-go`; planted defects: "API seeded defects
(hosted)", `pair` = `api-django-to-go`. Locally, with Docker (bash 4: run it on Linux):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-django-to-go out
```

## Limits

One application, JSON only, PostgreSQL on both sides, sequential requests, no load. Not compared: the Django admin,
`/docs`, `/openapi.json`, the `/auth/*` session endpoints, CORS requests with an `Origin`. Not reached by the corpus:
favoriting an article twice, long non-ASCII usernames, a timestamp on a whole second, JSON `NaN` and `Infinity`.
Nothing here says Go is faster or better than Django.

The Go port is MIT licensed like the original (`port/LICENSE-original`, "Copyright (c) 2021 RealWorld").
