---
name: rewrite-anything-express-to-nestjs
description: Port an Express backend to NestJS one endpoint at a time and check every response and every database row against the original with `rwa prove api`. Use when asked to rewrite, migrate or port an Express service (or some of its endpoints) to NestJS.
---

# Express to NestJS

You port a running Express service to NestJS. The original keeps running as the reference; `rwa prove api`
replays one request corpus against both and compares status, headers, body, database rows and the permission
matrix. An endpoint group is done when the same requests return the same responses from both services, the rows each
side stored are the same, and the access matrix shows no new open door.

Status: experimental until a hosted CI run of the proof is on the ledger (see `proof/README.md`). The proof here was
measured on one pair (the RealWorld backend, 19 endpoints, Postgres through Sequelize, Nest on its Express adapter). It
does not cover Fastify as the Nest adapter, validation pipes, DTO classes, streaming, uploads, websockets, background jobs
or performance.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the
unit you port. Otherwise follow the method below and read the rule files in the table.
For the Nest side of a pair whose original is not Express, read `packs/spring-to-nestjs` too.

1. **Inventory.** List the routes (`app.use`, routers, `router.get/post/...`), the middleware order, the models and the
   places that read `req.body`, `req.query`, `req.params`, `req.headers`. Note the global behaviour (`pre-port.04`).
2. **Run the original once** from its pinned commit in a container with its own database, call it with the corpus,
   and read `exchanges/old.jsonl` of the run before you write a line of the port.
3. **Scaffold the Nest app** with the same port, environment variables and database config. Create it with
   `bodyParser: false`, add the global prefix, the global exception filter and `enableCors()` (`nest.*`).
4. **Port the global behaviour next**, before any endpoint: the JSON body parser, the exception filter, the 404 answers,
   CORS. These cause most of the differences a first run shows.
5. **Port one endpoint group** into a controller and a provider (`handlers.*`), keeping the statement order
   (`per-unit.02`). Set the status code of every POST (`nest.04`).
6. **Compare.** `npx rewrite-anything prove api --config <config>`. Use `--no-probes --noise-runs 0` for a fast
   loop and the full run for the proof. Fix one cause per run.
7. **Report.** Keep the report, the board and the exchanges with the port. Say what the corpus does not reach.

## Rules in this pack

Ids are short; the full id is `express-to-nestjs/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (6) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (5) |
| [mappings/concepts.md](mappings/concepts.md) | port, fix | global, routing, handlers, errors, auth | `nest.*`, `handlers.*` (12) |

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, not against production: the corpus writes and
deletes. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow that does it.

