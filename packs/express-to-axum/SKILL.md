---
name: rewrite-anything-express-to-axum
description: Port an Express (Node.js) backend to Rust with Axum, Tokio and sqlx one endpoint group at a time, and check every response, database row and permission against the original with `rwa prove api`. Use when asked to rewrite, migrate or port an Express or Node.js service (or some of its endpoints) to Rust, Axum or Tokio.
---

# Express to Axum

You port a running Express service to Rust with Axum. The original keeps running as the reference; `rwa prove api`
replays one request corpus against both and compares status, headers, body, database rows and the permission
matrix. An endpoint group is done when the same requests return the same responses from both services, the rows each
side stored are the same, and the access matrix shows no new open door.

Status: experimental until a hosted CI run of the proof is on the ledger (see `proof/README.md`). The proof here was
measured on one pair (the RealWorld backend, Express 5 with Sequelize and Postgres, 19 endpoints). It does not cover
CORS headers, uploads, streaming, websockets, background jobs or performance.

## Guardrails

- Do not change the original service. It is the reference.
- Keep its database schema and its error texts. Many of the original's answers are JavaScript errors turned into
  500s; they are part of the API until a person decides otherwise (`errors.02`, `behaviour-to-keep.md`).
- Do not tighten what JavaScript accepts with Rust types: read bodies as `serde_json::Value` (`json.01`).
- Do not add a transaction, a validation or a clamp the original does not have. Each one is a seeded defect the proof
  catches (`examples/api-express-to-axum/rig/mutants.json`).

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the
unit you port. Otherwise follow the method below.

1. **Inventory.** List the routes (`app.use`, routers and their order), the middleware, the models and their
   associations, and every place that reads `req.body`, `req.query`, `req.params` and headers (`pre-port.*`).
2. **Run the original once** from its pinned commit in a container with its own database, with the ORM's query log
   on. Keep `exchanges/old.jsonl` and the SQL; dump the schema.
3. **Scaffold the Axum service**: the layers in Express' order (`routing.*`), the `AppError` type (`errors.01`),
   the JavaScript helpers (`json.*`), the schema and the pool (`data.01`), the auth extractor (`auth.*`), the
   Dockerfile (`build.*`).
4. **Port one endpoint group** in the original's statement order (`per-unit.*`).
5. **Compare.** `npx rewrite-anything prove api --config <config>`. Use `--no-probes --noise-runs 0` for a fast
   loop and the full run for the proof. Fix one cause per run, in the port, never in the original.
6. **Plant defects.** Put one realistic mistake at a time in the port (a dropped owner check, a renamed key, a clamped
   limit), run the proof, and expect a finding; give every miss a reason. The rewrite-anything repository has a runner
   for this (`scripts/api-proof/mutants.mjs`).
7. **Report.** Keep the report, the board, the seeded-defect table and the port log with the port. Say what the
   corpus does not reach.

## Rules in this pack

Ids are short; the full id is `express-to-axum/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (6) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (7) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (7) |
| [mappings/auth.md](mappings/auth.md) | port, fix | auth | `auth.*` (6) |
| [mappings/behaviour-to-keep.md](mappings/behaviour-to-keep.md) | port, fix | all | `keep.*` (9) |
| [mappings/build.md](mappings/build.md) | scaffold, prove | global, build | `build.*` (6) |
| [mappings/data.md](mappings/data.md) | scaffold, port, fix | data, query | `data.*` (11) |
| [mappings/errors.md](mappings/errors.md) | port, fix | errors, handlers | `errors.*` (6) |
| [mappings/json.md](mappings/json.md) | port, fix | handlers, serialization | `json.*` (7) |
| [mappings/routing.md](mappings/routing.md) | scaffold, port, fix | global, routing, query | `routing.*` (10) |

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, not against production: the corpus writes and
deletes. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow that does it; a Rust
port names its lock file as `buildCache` so the hosted build reuses its dependency layers.
