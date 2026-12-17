# Example: RealWorld (Conduit), Spring Boot 2.6 to Go

A Go port of a Spring Boot backend, proven by `rwa prove api` **in this repository's CI on a GitHub-hosted ubuntu
runner**, with nothing run on a maintainer's machine.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Spring Boot 2.6.3 + MyBatis + SQLite (Java 11) | Go 1.26: net/http, sqlc + `database/sql` + modernc.org/sqlite, log/slog | 630 of 630 (verdict `pass`) | 0 / 0 / 0 (one waiver, below) | 0 of 601 requests differ between two runs of the original |

Hosted run [49977813256](https://github.com/farisbasha/rewrite-anything/actions/runs/49977813256): 267 requests and 334
generated probes per side (601), 6 database tables and 23 access-matrix rows.

The report is [results/proof-report.v0.json](results/proof-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`, the seeded defects
`results/mutants.json`.

The original is [gothinkster/spring-boot-realworld-example-app](https://github.com/gothinkster/spring-boot-realworld-example-app)
(MIT) at the commit in `pins.env`, the same original as [api-spring-to-nestjs](../api-spring-to-nestjs). **GraphQL is
outside the proof boundary** (the original also serves `/graphql` through Netflix DGS; no request touches it).

## The target, and why

Go 1.26 standard library: `net/http` with Go 1.22 method patterns for routing, `log/slog` for logs, sqlc over
`database/sql` for data. Gin is more popular, but its own 404, 405, trailing-slash redirects and binding rules sit
between the port and the Spring behaviour it must copy; `ServeMux` plus one wrapping handler expresses Spring
Security's filter chain directly, and chi was not needed. The database stays **SQLite** because the original is SQLite
(sqlite-jdbc): the port runs the original's Flyway schema with the pure-Go driver `modernc.org/sqlite`, so the logical
tables are read with one SQL on both sides. pgx is the driver for a Postgres original; it is used by the express-to-go
pack, whose original is Postgres.

## What is compared

- The RealWorld conformance collection (Bruno, rewritten at fetch time because the original serves at `/`), the 67
  `flow/` requests of `api-spring-to-nestjs` **imported unchanged** through
  [examples/adapters/config-requests](../adapters/config-requests) (not copied), and this pair's own requests: 11 `cors/`
  and 32 `edge/` requests for rules the shared corpus does not reach. Generated edge probes on top.
- Status, content type, the `www-authenticate`, `allow`, `location`, `vary` and `access-control-*` headers, and the
  normalised JSON body of every response.
- Six logical tables (users, articles, comments, follows, favorites, tags) read from each side's SQLite file.
- An access matrix by three roles (anonymous, a second user, as written).

## Seeded defects

Hosted run [49980915676](https://github.com/farisbasha/rewrite-anything/actions/runs/49980915676) (workflow "API seeded defects
(hosted)", `rwa prove api --no-probes --noise-runs 0` per defect): the unmodified port first (no finding), then one planted
defect at a time from [rig/mutants.json](rig/mutants.json). **13 of 16 caught**, every result as its table expects.
The three misses are named before the run: a cap of 100 needs more than 100 rows, and the comparator masks timestamps
and compares media types without parameters by design; `port/src/json_test.go` covers those two.

| defect | caught | expected | first finding, or why it is missed |
|---|---|---|---|
| `no-author-check-article-delete`: any user can delete any article | yes | caught | DELETE /articles/{{slug}} returns 204 on go; spring returns 403 |
| `comment-delete-any-author`: any logged-in user can delete someone else's comment | yes | caught | DELETE /articles/{{slug}}/comments/{{cid}} returns 204 on go; spring returns 403 |
| `tags-not-stored`: tags of a new article are not linked to it | yes | caught | articles.tags: stored value differs for 3 row(s), e.g. {author=ann_r1, title=Second, Flow? Article. r1}: "flow,other" vs null |
| `password-stored-plain`: password stored without hashing at registration | yes | caught | POST /users/login returns 422 on go; spring returns 200 |
| `error-envelope`: validation error body key renamed | yes | caught | POST /users: error body shape differs (status 422) |
| `unauthorized-403`: 401 answered as 403 | yes | caught | GET /user returns 403 on go; spring returns 401 |
| `validation-message`: another message for a blank username | yes | caught | POST /users: error body wording differs (status 422) |
| `pagination-limit-cap`: limit above 100 is no longer capped | no | missed | Too few rows: no request of the corpus has more than 100 articles to list, so a cap of 100 and no cap give the same answer. |
| `favorite-count-off`: list views report one favourite too many | yes | caught | GET /articles: value of `articles[0].favoritesCount` differs |
| `profile-following-always-false`: profiles never show that the reader follows the author | yes | caught | POST /profiles/feedc_{{uid}}/follow: value of `profile.following` differs |
| `delete-article-200`: deleting an article answers 200 with a body instead of 204 | yes | caught | DELETE /articles/{{slug}}: content type is "application/json" on go, "none" on spring |
| `content-type-charset`: JSON answered with a charset | no | missed | The comparator compares the media type without its parameters (compare/response. |
| `gate-after-routing`: the security gate no longer stops anonymous requests before routing | yes | caught | GET /articles/feed anonymously: spring denied (401), go error (500) |
| `cors-vary-missing`: the Vary headers of the CORS filter are dropped | yes | caught | POST /users: header vary is "(absent)" on go, "Origin, Access-Control-Request-Method, Access-Control-Request-Headers" on spring |
| `update-password-hashed`: PUT /user hashes the new password (the original stores it as sent) | yes | caught | POST /users/login returns 200 on go; spring returns 422 |
| `time-format-trailing-zeros`: timestamps drop trailing zeros of the milliseconds (time.RFC3339Nano) | no | missed | Timestamps are masked by the built-in timestamps normaliser before the bodies are compared, so a format change inside an ISO timestamp is invisible to |

## What it took

The port was translated from the NestJS port of the same original plus the Java sources, so the first hosted run
already matched; the runs after that added requests and found what neither port had been tested on. Run by run:
[packs/spring-to-go/mappings/port-log.md](../../packs/spring-to-go/mappings/port-log.md). The quirks the port keeps on
purpose: [behaviour-to-keep.md](../../packs/spring-to-go/mappings/behaviour-to-keep.md).

One waiver, `corpus-cascade-both-sides`, and one normalisation (`articles[].tagList` sorted), both for the same causes
as in api-spring-to-nestjs (its README explains them).

## Reproduce

In CI: Actions, "API proof (hosted)", `pair` = `spring-to-go`; seeded defects: "API seeded defects (hosted)",
`pair` = `api-spring-to-go`. Locally, with Docker:

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-spring-to-go out
node scripts/api-proof/mutants.mjs examples/api-spring-to-go --rwa-args "--no-probes --noise-runs 0"
```

The port's unit tests (Java helpers, and what the comparator cannot see: timestamp formats, HTML escaping, error key
order): `cd port && go test ./...`. After a change to `src/store/queries.sql` run `sqlc generate` (sqlc 1.31).

Caching: the port image downloads modules in their own layer and builds with BuildKit cache mounts, so a rebuild on the
same machine recompiles only what changed (the seeded-defect job rebuilds the port once per defect). A hosted proof job
starts on a fresh VM and the workflow keeps no cache by design (see docs/threat-model.md), so each proof run builds the
port from scratch.

## Limits

REST and JSON only, no GraphQL, no decimals in this application (so no rule about `BigDecimal`), no `null` in any
answer of the original (json.03 is not reached). One database engine on both sides. No side effects (the original sends
no mail). The access matrix ran `GET` endpoints only. Two seeded defects are invisible to the comparator by design
(masked timestamps, media type parameters); unit tests cover them. Nothing here says Go is better or worse than Spring Boot.

The Go port is MIT licensed like the original (`port/LICENSE-original`, copyright Aisensiy); the schema and SQL are the
original's, the code is new.
