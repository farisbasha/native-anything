---
name: rewrite-anything-express-to-go
description: Port an Express backend to Go (standard library net/http, pgx, sqlc, log/slog) one endpoint group at a time and check every response and every database row against the original with `rwa prove api`. Use when asked to rewrite, migrate or port an Express (Node.js) service, or some of its endpoints, to Go.
---

# Express to Go

You port a running Express service to Go. The original keeps running as the reference; `rwa prove api` replays one
request corpus against both and compares status, headers, body, database rows and the permission matrix. An endpoint
group is done when the same requests return the same responses from both services, the rows each side stored are the
same, and the access matrix shows no new open door.

The target is the Go standard library: `net/http` with one handler that owns the route table (Express's case and
trailing-slash rules), pgx on the same Postgres, sqlc for the statements whose text is fixed, `log/slog`. A router
such as Gin or chi adds its own 404, 405 and slash rules on top of the ones you must copy.

Status: experimental until the proof is in the ledger (see `proof/README.md`). Measured on one application: the
RealWorld backend on Express 5, Sequelize 6 and Postgres (19 endpoints), the original the other express-to-* packs use.
It does not cover streaming, uploads, websockets, background jobs, load or other ORMs.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the
unit you port. Otherwise follow the method below and read the rule files in the table.

## Method

1. **Inventory.** List `app.use` and the routers in registration order, the middleware (CORS, body parser, token),
   the error handler, the models and every place that reads `req.body`, `req.query`, `req.params`, `req.headers`.
2. **Run the original once** from its pinned commit with its own Postgres, with `log_statement=all`, and keep two
   things: `pg_dump -s` of the schema the ORM created (`data.01`) and the statements it sent (`data.02`). Read
   `exchanges/old.jsonl` of a run: most 500 bodies are JavaScript or Postgres error texts (`runtime.md`).
3. **Scaffold the Go service** with the same environment variables, the schema from step 2, `sqlc.yaml`
   (`engine: postgresql`, `sql_package: pgx/v5`) and one `ServeHTTP` that runs CORS, the body parser and the route
   table in Express's order (`routing.*`).
4. **Port the JavaScript runtime first**: a V8-faithful `JSON.parse`, `destructure` and `read` for TypeError texts,
   `truthy`, `parseInt`, `String(n)`, `JSON.stringify` (`js.*`). Check them against messages printed by Node.
5. **Port one endpoint group.** Keep the statement order (an insert before a loop that throws leaves a row behind),
   the logged SQL for lists, Sequelize's literal rendering for values from the request (`data.04`, `data.05`).
6. **Compare.** `npx rewrite-anything prove api --config <config>`; `--no-probes --noise-runs 0` while fixing, the
   full run for the result. Fix one cause per run and write it in the port log.
7. **Plant defects** with `node scripts/api-proof/mutants.mjs <proof dir>`; a defect the proof misses is a request the
   corpus lacks or a blind spot of the comparator: write which.

## Rules in this pack

Ids are short; the full id is `express-to-go/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (6) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (7) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (7) |
| [mappings/routing.md](mappings/routing.md) | port, fix | global, routing, auth | `routing.*` (7), `auth.*` (4), `errors.*` (1) |
| [mappings/runtime.md](mappings/runtime.md) | port, fix | global, requests, errors, validation | `js.*` (13) |
| [mappings/data.md](mappings/data.md) | scaffold, port, fix | data | `data.*` (13) |

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, never against production: the corpus writes and
deletes. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow that does it.
