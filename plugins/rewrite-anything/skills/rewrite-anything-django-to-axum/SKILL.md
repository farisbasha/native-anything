---
name: rewrite-anything-django-to-axum
description: Port a Django (django-ninja or Django REST style) JSON API to Rust with Axum, Tokio and sqlx one route group at a time, and check every response, database row, mail, webhook and permission against the original with `rwa prove api`. Use when asked to rewrite, migrate or port a Django or Python backend (or some of its routes) to Rust, Axum or Tokio.
---

# Django to Axum

You port a running Django service to Rust with Axum. The original keeps running as the reference; `rwa prove api`
replays one request corpus against both and compares status, headers, body, database rows, side effects (mail and
webhooks) and the permission matrix. A route group is done when the same requests return the same responses from both
services, the rows and side effects are the same, and the access matrix shows no new open door.

Status: experimental until a hosted CI run of the proof is on the ledger (see `proof/README.md`). The proof here was
measured on one pair (the Django Ninja RealWorld backend with mail and webhook side effects, PostgreSQL, 19 routes).
It does not cover the Django admin, CORS, uploads, background jobs or performance.

## Guardrails

- Do not change the original service. It is the reference.
- Commit `proof/PREREG.md` before any port file.
- pydantic does not run in the port: write each validation decision and message from the original's recorded answers
  or the original itself (`ninja.*`), never from memory.
- Keep Django's schema, its reversed follower table and its missing transactions (`data.*`).
- Side effects run inside the request after the write; a failure is Django's 500 page (`effects.*`).

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4).

1. **Inventory.** `config/urls.py` (the exception handlers), each app's `api.py`, `schemas.py` and `models.py`,
   `settings.py` (auth, hashers, mail), and every call that sends mail or calls out (`pre-port.*`).
2. **Run the original** from its pinned commit with its own database, and keep its recorded answers.
3. **Scaffold**: the URL resolution and error pages (`routing.*`), the body reader and validators (`ninja.*`), the
   schema and pool (`data.*`), passwords and tokens (`auth.*`), the side effects (`effects.*`), the Dockerfile (`build.*`).
4. **Port one route group** in the original's order (`per-unit.*`).
5. **Compare.** `npx rewrite-anything prove api --config <config>`, with the mail and HTTP sinks on.
6. **Plant defects** one at a time and expect a finding; give every miss a reason (`proof/DEFECTS.md`).
7. **Report.** Keep the report, the board, the port log and the defect table with the port.

## Rules in this pack

Ids are short; the full id is `django-to-axum/<id>`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (6) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (5) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (7) |
| [mappings/auth.md](mappings/auth.md) | port, fix | auth | `auth.*` (4) |
| [mappings/build.md](mappings/build.md) | scaffold, prove | global, build | `build.*` (3) |
| [mappings/data.md](mappings/data.md) | scaffold, port, fix | data, query | `data.*` (9) |
| [mappings/effects.md](mappings/effects.md) | port, fix | effects | `effects.*` (4) |
| [mappings/ninja.md](mappings/ninja.md) | port, fix | handlers, validation, serialization | `ninja.*` (6) |
| [mappings/routing.md](mappings/routing.md) | scaffold, port, fix | global, routing, errors | `routing.*` (6) |

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, not against production: the corpus writes, deletes
and sends mail. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow.
