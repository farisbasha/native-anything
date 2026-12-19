# Example: RealWorld (Conduit), Laravel 9 to Go (net/http, database/sql)

A Go port (standard library `net/http`, `database/sql` with the `pgx/v5` driver, `golang.org/x/crypto/bcrypt`,
`net/smtp`) of the Laravel RealWorld backend
[f1amy/laravel-realworld-example-app](https://github.com/f1amy/laravel-realworld-example-app) (MIT, commit `c14fb83`,
with the proof folder's mail, webhook, soft-delete and stable-order fixture patches), proven by `rwa prove api` **in
this repository's CI on a GitHub-hosted ubuntu runner**.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Laravel 9.17 + PHP 8.1 + PostgreSQL 17 | Go 1.26 + net/http + database/sql (pgx 5.13) + PostgreSQL 17, same schema | 471 of 471 (verdict `pass`) | 0 / 0 / 0, two inherited waivers | 0 of 419 requests differ between two runs of the original |

The report is [results/proof-report.v0.json](results/proof-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`. They are the artifact of the
ledger run 50406855904 from `main` (ledger entry `laravel-to-go/2026-12-18-50406855904`); the branch runs 50380086830
and 50377003916 gave the same numbers. Pre-registration, port log and planted defects:
[packs/laravel-to-go/proof](../../packs/laravel-to-go/proof).

## What is compared

419 requests per run: the RealWorld conformance collection (Bruno) and the 11 `fx-*` side-effect requests of
`examples/api-laravel-express`, imported with `examples/adapters/config-requests` (168 together), and 251 generated
probes. With 46 access-matrix rows (isolated write trials) and 6 database tables, 471 items. The sinks captured 16 mails
and webhook calls on each side (4 mails, 12 webhook calls), the same. Every behaviour header of every answer is
compared too (`Vary`, `Cache-Control`, `Allow`, the media type and its charset). The same corpus, patches and waivers
as the Axum port of this original; the item count is higher than that port's 455 because the shared probe generator
has changed since that run (it now adds 405 and 415 probes, #503: 23 of the 251 here).

## How the port was made

From the original's source and its vendor folder (Laravel 9.17), with the Axum port of the same original as the map
for each handler's order. The original ran locally on PHP 8.1 with a private PostgreSQL whose statement log gave the
SQL. Go-specific work: an ordered value type for PHP arrays (`port/src/phpjson.go`), `json_encode` and the exception
handler's pretty JSON, PHP's number and string rules (`port/src/php.go`), the validator (`port/src/validate.go`, the
URL pattern copied from the vendor folder and flattened for RE2), a front handler that answers 404, 405 and OPTIONS
before `http.ServeMux` and adds `HandleCors` and Symfony's headers to every answer (`port/src/main.go`,
`port/src/headers.go`), bcrypt with Laravel's `$2y$` prefix and 72-byte cut. Unit tests: `go test ./src`. The port
log says what each local run found.

## Can the proof fail? Seeded defects

Seventeen planted Go porting mistakes, one at a time (hosted run 50380093845): 15 caught, including two missing policy
checks, a hard delete of a soft-deleted comment, an extra mail, a mail on every follow, a webhook without its author,
`favorited` shown to anonymous readers, a nil slice encoded as `null`, a `charset` on JSON, `HandleCors` missing from
the router's own answers, no default `Cache-Control`, a weaker bcrypt cost and Go's RFC 3339 timestamps. Missed, as
predicted: the 422 `errors` keys in Go's sorted map order and `encoding/json`'s `\u003c` escaping, because the judge
compares parsed bodies. Table: [packs/laravel-to-go/proof/DEFECTS.md](../../packs/laravel-to-go/proof/DEFECTS.md).

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `laravel-to-go`; planted defects: "API seeded defects
(hosted)", `pair` = `api-laravel-to-go`. Locally, with Docker (bash 4: run it on Linux):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-laravel-to-go out
```

Containers are named `rwa-lg-*`; the host ports are 18311 (original), 18312 (port) and 15201 (PostgreSQL).

## Limits

One API shape, JSON only, PostgreSQL on both sides, sequential requests, no load. Waived (inherited from the
laravel-to-axum config): requests without `Accept: application/json` (`json-only`) and one cascade of the original's
unique slug (`no-duplicate-titles`). Not compared: the MySQL variant, rate limits, CORS requests with an `Origin`.
Nothing here says Go is faster or better than Laravel.

The Go port is MIT licensed like the original (`port/LICENSE-original`, "Copyright (c) 2021 f1amy").
