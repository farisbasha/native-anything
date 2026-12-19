# Example: Ruby China (Rails 8) JSON API to Go (net/http, pgx)

A Go port (standard library `net/http`, the `pgx/v5` native interface with hand-written SQL, `golang.org/x/crypto/bcrypt`)
of the JSON API of [ruby-china/ruby-china](https://github.com/ruby-china/ruby-china) (MIT, commit `0bad08a`, Rails 8.0.3,
Ruby 3.4, Doorkeeper, Devise, CanCan, jbuilder), proven by `rwa prove api` on a GitHub-hosted ubuntu runner against Ruby
China itself. The port covers `/api/v3/*` and `POST /oauth/token`; the web pages, uploads and WebSocket are not ported.

| | |
|---|---|
| requests per run | 846 (277 written for this application, imported from `examples/api-rails-to-express`, 569 generated probes) |
| items passing | 953 of 953 (846 requests, 99 endpoint access rows, 8 database tables), verdict `pass` |
| counted findings | 0 high, 0 medium, 0 low; no waiver |
| noise floor | Rails differs from itself on 0 of 846 requests |
| compared | responses with every behaviour header and cookie (#502), 8 logical DB tables, access matrix (anonymous, a second user, as written) with isolated write trials |

Board: [results/report.html](results/report.html). Agent file: `results/findings.json`. They are the artifact of the
hosted branch run 50453945381 after the last rebase on `main` (the same numbers as the Axum port's ledger run 50338706561 of this original); the run
without probes 50422335968 gave 384 of 384 and the full run 50423900247 before the rebase 953 of 953. Pre-registration, port log and planted defects:
[packs/rails-to-go/proof](../../packs/rails-to-go/proof).

## How the port was made

The Axum port of the same original (`examples/api-rails-to-axum`, 953 of 953) was the map for each handler's order and
the original's API controllers, ability and jbuilder views were read at the pin to check it. One front
`http.Handler` walks the original's route table (`port/src/main.go`, `port/src/routes.go`); values are ordered objects
with Ruby's number literals (`port/src/val.go`); rows come through the pgx native interface with their PostgreSQL types
(`port/src/db.go`); the views keep jbuilder's keys and the fragment cache's staleness (`port/src/views.go`); the
callbacks and inline jobs run as SQL in their order (`port/src/topics.go`, `port/src/models.go`); the Markdown subset's
backreference and lookaround patterns are hand-written scanners, because Go's RE2 has neither
(`port/src/markdown.go`). `go vet` runs in the image build; the unit tests (`go test ./src` in `port/`, `port/src/port_test.go`) passed in the first hosted builds and are not part of the image, so a planted defect reaches the judge. Nothing was
built or run on the porting machine: every build and run was on a GitHub-hosted runner.

## Can the proof fail? Seeded defects

Eighteen planted Go porting mistakes, one at a time against Ruby China (hosted runs 50430766148 and 50430768963): 16
caught, including three missing ability checks, a hard delete, two wrong time formats, a lost key, a key dropped by
`omitempty`, a nil slice encoded as `null`, `http.NotFound` for an unknown API path, a lost session cookie and a lost
`Vary: Accept`. Missed, as predicted before the port: no topic has exactly five likes, and the judge compares bodies
by key, not key order. Table: [packs/rails-to-go/proof/DEFECTS.md](../../packs/rails-to-go/proof/DEFECTS.md).

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `rails-to-go`; planted defects: "API seeded defects
(hosted)", `pair` = `api-rails-to-go`. Locally, with Docker (bash 4: run it on Linux):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-rails-to-go out
```

Containers are named `rwa-rg-*`; the host ports are 18321 (original), 18322 (port), 15321 (PostgreSQL), 16321 and
16322 (Redis).

## Limits

Same as the Express and Axum ports of this original: one corpus, JSON only, the Markdown subset, two fixture patches of
the original (inline jobs, a stable topic order; `patches/README.md`), `RWA_STRICT_ACTIVE_MARK=1`. Not measured:
Devise mails, the search index, ActionCable, uploads, `HEAD`, CORS requests with an `Origin`, ETag, concurrency,
timing. Nothing here says Go is faster or better than Rails.

The Go port is MIT licensed like the original (`port/LICENSE-original`); `port/src/public/*.html` are the original's pages.
