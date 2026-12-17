---
name: rewrite-anything-flask-to-axum
description: Port a Flask JSON API (webargs, marshmallow, flask-jwt-extended, SQLAlchemy) to Rust with Axum, Tokio and sqlx one view at a time, and check every response, database row and permission against the original with `rwa prove api`. Use when asked to rewrite, migrate or port a Flask or Python backend (or some of its endpoints) to Rust, Axum or Tokio.
---

# Flask to Axum

You port a running Flask service to Rust with Axum. The original keeps running as the reference; `rwa prove api`
replays one request corpus against both and compares status, headers, body, database rows and the permission matrix.
A view is done when the same requests return the same responses from both services, the rows are the same, and the
access matrix shows no new open door.

Status: experimental until a hosted CI run of the proof is on the ledger (see `proof/README.md`). The proof here was
measured on one pair (the Flask RealWorld backend on SQLite, 19 routes). It does not cover CORS headers, uploads,
background jobs or performance.

## Guardrails

- Do not change the original service. It is the reference.
- Commit `proof/PREREG.md` before any port file.
- marshmallow and webargs do not run in the port: write each decision from the library at the original's pinned
  version and from its recorded answers, never from memory or from another port (`marsh.*`, `auth.04`).
- Keep the original's database engine, tables and statements (`data.*`, `stacks/rust` `setup.06`).
- Where Python raises, answer Werkzeug's 500 page at the same point (`marsh.05`, `data.08`).

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4).

1. **Inventory.** `app.py` (blueprints, error handlers, `strict_slashes`), each blueprint's `views.py` with its
   decorators, `serializers.py`, `models.py`, `settings.py` (JWT and bcrypt settings) (`pre-port.*`).
2. **Run the original** from its pinned commit with its own database, keep its recorded answers, and log its SQL once.
3. **Scaffold**: the front layer and error pages (`routing.*`), the body loader (`marsh.*`), the token checks
   (`auth.*`), the schema and statements (`data.*`), the Dockerfile (`stacks/rust` `setup.07`).
4. **Port one view** in the original's order (`per-unit.*`).
5. **Compare.** `npx rewrite-anything prove api --config <config>`.
6. **Plant defects** one at a time and expect a finding; give every miss a reason (`proof/DEFECTS.md`).
7. **Report.** Keep the report, the board, the port log and the defect table with the port.

## Rules in this pack

Ids are short; the full id is `flask-to-axum/<id>`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (5) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (6) |
| [mappings/auth.md](mappings/auth.md) | port, fix | auth | `auth.*` (7) |
| [mappings/data.md](mappings/data.md) | scaffold, port, fix | data, query | `data.*` (8) |
| [mappings/marshmallow.md](mappings/marshmallow.md) | port, fix | handlers, validation, serialization | `marsh.*` (9) |
| [mappings/routing.md](mappings/routing.md) | scaffold, port, fix | global, routing, errors | `routing.*` (7) |

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, not against production: the corpus writes and
deletes. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow.
