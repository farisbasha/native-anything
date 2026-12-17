---
name: rewrite-anything-django-to-fastapi
description: Port a Django Ninja or Django REST framework JSON API to FastAPI (psycopg or SQLAlchemy with Alembic) one endpoint group at a time and check every response, database row, mail and permission against the original with `rwa prove api`. Use when asked to rewrite, migrate or port a Django backend (or some of its routes) to FastAPI or Python async.
---

# Django to FastAPI

You port a running Django Ninja or Django REST framework service to FastAPI. The original keeps running as the reference; `rwa prove api`
replays one request corpus against both and compares status, headers, body, database rows, mails, webhooks and the
permission matrix. An endpoint group is done when the same requests return the same responses from both services and
the rows each side stored are the same.

The status comes from the proof ledger (see `proof/README.md`). Two applications: the RealWorld backend by c4ffein
(Django Ninja, 19 endpoints, ported with psycopg) and Baby Buddy (Django REST framework, 18 ViewSets, sessions and API
keys, ported with SQLAlchemy and Alembic on the original's schema; `proof/babybuddy/`). Neither covers CORS, uploads,
websockets, background jobs, the Django admin, Swagger or performance.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the unit
you port. Otherwise follow the method below.

1. **Inventory.** Read the URL conf (a `NinjaAPI` and its routers, or DRF's router and ViewSets), each app's views,
   schemas or serializers, filters, permissions and `models.py`, then the settings (`REST_FRAMEWORK`, middleware,
   auth, hashers, email). List models, relations,
   signals, management commands, tasks, and anything that sends mail or calls out (`pre-port.04`).
2. **Run the original once** from its pinned commit in a container with its own PostgreSQL. Send a request for every
   route, then the failing ones: no body, bad JSON, a wrong type, a negative `limit`, a duplicate, a garbage token,
   a wrong method. Write down every status and body. Django answers some of them with its HTML pages.
3. **Scaffold the FastAPI service**: config, pool and schema (`data.*`, or `orm.*` with SQLAlchemy and Alembic), the
   handlers and error answers (`routing.*`; for DRF `drf.*`), the body and fields (`validation.*`; for DRF
   `drf-fields.md`), lists (`lists.*`), the auth code (`auth.*`; Django sessions and CSRF `sess.*`).
4. **Port one route group** in the original order of checks: auth, body and query validation, lookup, permission, write,
   side effect, response. Reuse the pydantic schemas of the original; they are the contract.
5. **Compare.** `npx rewrite-anything prove api --config <config>`. Use `--no-probes --noise-runs 0` for a fast loop and
   the full run for the proof. Fix NEW, never OLD, one cause per run.
6. **Report.** Keep the report, the board and the logs with the port. Say what the corpus does not reach.

## Rules in this pack

Ids are short; the full id is `django-to-fastapi/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (6) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (7) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (6) |
| [mappings/auth.md](mappings/auth.md) | port, fix | auth | `auth.*` (10) |
| [mappings/behaviour-to-keep.md](mappings/behaviour-to-keep.md) | port, fix | all | `keep.*` (9) |
| [mappings/data.md](mappings/data.md) | port, fix | data | `data.*` (12) |
| [mappings/drf.md](mappings/drf.md) | port, fix | routing, errors, auth | `drf.*` (10) |
| [mappings/drf-fields.md](mappings/drf-fields.md) | port, fix | validation | `fields.*` (7), `tags.*` (2) |
| [mappings/lists.md](mappings/lists.md) | port, fix | query, routing | `lists.*` (5) |
| [mappings/orm.md](mappings/orm.md) | scaffold, port, fix | data | `orm.*` (8) |
| [mappings/sessions.md](mappings/sessions.md) | port, fix | auth | `sess.*` (9) |
| [mappings/routing.md](mappings/routing.md) | port, fix | routing, errors | `routing.*` (12) |
| [mappings/validation.md](mappings/validation.md) | port, fix | validation, query | `validation.*` (10) |

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, not against production: the corpus writes and
deletes. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow that does it.
