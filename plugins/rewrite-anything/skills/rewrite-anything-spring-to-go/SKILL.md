---
name: rewrite-anything-spring-to-go
description: Port a Spring Boot REST backend to Go (standard library net/http, sqlc, log/slog) one endpoint at a time and check every response and every database row against the original with `rwa prove api`. Use when asked to rewrite, migrate or port a Spring Boot (Spring MVC, Spring Security, MyBatis or JPA) service to Go.
---

# Spring Boot to Go

You port a running Spring Boot service to Go. The original keeps running as the reference; `rwa prove api` replays
one request corpus against both and compares status, headers, body, database rows and the permission matrix. An
endpoint is done when the same request returns the same response from both services, the rows each side stored are
the same, and the access matrix shows no new open door.

The target is the Go standard library: `net/http` with Go 1.22 method patterns (`"GET /articles/{slug}"`), sqlc for the
SQL the original's mappers hold, `database/sql`, `log/slog`. Gin, Echo or chi are more code between you and the
behaviour you must copy (their 404, 405, trailing slash and binding rules are their own); add a router only when the
original's routing cannot be expressed with `ServeMux` and one wrapping handler.

Status: experimental until the proof is in the ledger (see `proof/README.md`). Measured on one pair: the RealWorld
backend (REST part, 19 endpoints, SQLite through MyBatis), the same original and corpus as `spring-to-nestjs`. It does
not cover GraphQL, decimals, streaming, uploads, websockets, scheduled jobs or performance.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the
unit you port. Otherwise follow the method below and read the rule files in the table.

## Method

1. **Inventory.** List the `@RestController` classes and their paths, the security configuration (public paths, CORS),
   custom filters, `@RestControllerAdvice` handlers, validation annotations, the mapper XML or repositories, and
   `application.properties` (Jackson options, the database URL).
2. **Run the original once** from its pinned commit in a container with a mounted data directory, call it with the
   corpus, and read `exchanges/old.jsonl` of the run. The real answers settle what the source leaves open.
3. **Scaffold the Go service.** `go.mod`, the original's schema in `store/schema.sql`, `sqlc.yaml` with the overrides of
   `data.06` and `data.07`, one `server` type whose `ServeHTTP` runs CORS, the token filter and the security gate before
   the mux (`routing.02`). Read the body yourself (`requests.01`).
4. **Port the global behaviour first**: the gate (401, empty body), Spring Boot's error page, 405 with `Allow`,
   `OPTIONS`, the trailing slash, `application/json` without a charset, `recover()` into a 500. These cause most of the
   differences a first run shows.
5. **Port one endpoint.** Static mapper SQL goes to `queries.sql` (run `sqlc generate`), dynamic SQL to `mapper.go`.
   Keep the statement order: binding and validation run before the 404 lookup.
6. **Compare.** `npx rewrite-anything prove api --config <config>`, with `--no-probes --noise-runs 0` while fixing. Each
   finding names the request, what differs and a fix hint. Fix one cause per run.
7. **Plant defects.** `node scripts/api-proof/mutants.mjs <proof dir>` checks that the proof catches what you would
   break by mistake (auth, status, error body, stored rows). A miss is reported, never hidden.
8. **Report.** Keep the report, the board, the exchanges and `mutants.json` with the port. Say what the corpus does
   not reach.

## Rules in this pack

Ids are short; the full id is `spring-to-go/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (7) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (9) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (10) |
| [mappings/routing.md](mappings/routing.md) | port, fix | global, routing, auth | `routing.*` (12), `cors.*` (6) |
| [mappings/json.md](mappings/json.md) | port, fix | global, requests, errors | `json.*` (10) |
| [mappings/requests.md](mappings/requests.md) | port, fix | requests, validation, errors, auth | `requests.*` (10), `auth.*` (4) |
| [mappings/data.md](mappings/data.md) | scaffold, port, fix | data | `data.*` (12) |
| [mappings/behaviour-to-keep.md](mappings/behaviour-to-keep.md) | port, fix | all | `keep.*` (19) |
| [mappings/port-log.md](mappings/port-log.md) | port, fix | all | `log.*` |

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, never against production: the corpus writes and
deletes. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow that does it.
