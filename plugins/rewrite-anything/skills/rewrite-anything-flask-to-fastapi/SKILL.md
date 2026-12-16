---
name: rewrite-anything-flask-to-fastapi
description: Port a Flask API to FastAPI one endpoint at a time and check every response and every database row against the original with `rwa parity api`. Use when asked to rewrite, migrate or port a Flask service (or some of its endpoints) to FastAPI.
---

# Flask to FastAPI

You port a running Flask service to FastAPI. The original keeps running as the reference; `rwa parity api` replays one
request corpus against both and compares status, headers, body, database rows and the permission matrix. An endpoint
is done when the same request returns the same response from both services, the rows each side stored are the same, and
the access matrix shows no new open door.

The proof here was measured on one pair (the RealWorld backend: 19 endpoints, SQLite through SQLAlchemy). It does not
cover streaming, uploads, websockets, background jobs, load, or the OpenAPI document FastAPI generates.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the
unit you port. Otherwise follow the method below and read the rule files in the table.

## Method

1. **Inventory.** List blueprints and routes (`@blueprint.route`, `methods=`), decorators in their order
   (`jwt_required`, `use_kwargs`, `marshal_with`), models, schemas (marshmallow fields and `pre_load`/`post_dump`
   hooks), error handlers, `strict_slashes`, CORS and every config value that changes behaviour.
2. **Run the original once.** Build it from its pinned commit in a container with its own database (an archived
   project needs a patched dependency set; see `examples/api-flask-to-fastapi/rig`). Replay the corpus and read the
   exchanges (`exchanges/old.jsonl`) before writing the port. Most answers you need (the exact error body, the
   content type, the status for a missing row) are there, not in the source.
3. **Scaffold FastAPI.** Same port, same environment variables (`DATABASE_URL`, secret), tables created at start. Turn
   off the docs and OpenAPI routes (`docs_url=None, redoc_url=None, openapi_url=None`): the original has none.
4. **Port the global behaviour first:** exception handlers for HTTP errors and validation errors, the not-found and
   method-not-allowed pages, trailing slashes, `OPTIONS` and `Allow`, then the token check. Most first-run findings are here
   (`mappings/concepts.md`).
5. **Port one endpoint.** Read the handler and everything its decorators do, then the body loading and the dump. Keep the
   statement order: it decides which error a bad request produces.
6. **Compare.** `npx rewrite-anything parity api --config <config>`. One cause per run. `--no-probes --noise-runs 0` for a
   fast loop, the full run for the proof. When the original crashes, read its log for the exception and reproduce the
   status, not the stack trace.
7. **Report.** Keep the report, board and exchanges with the port. Say what the corpus does not reach.

## Rules in this pack

Ids are short; the full id is `flask-to-fastapi/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (6) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (7) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (6) |
| [mappings/behaviour-to-keep.md](mappings/behaviour-to-keep.md) | port, fix | all | `keep.*` (20) |
| [mappings/concepts.md](mappings/concepts.md) | port, fix | global, routing, requests, validation, auth, data | `routing.*`, `requests.*`, `auth.*`, `data.*` (22) |

## Where to run it

In containers on a CI runner or a throw-away host, never against production: the corpus writes and deletes.
`docs/api-proofs.md` describes the hosted workflow.
