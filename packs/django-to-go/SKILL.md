---
name: rewrite-anything-django-to-go
description: Port a Django (django-ninja or Django REST style) JSON API to Go on the standard library's net/http with pgx one endpoint at a time, and check every response, database row, mail, webhook and permission against the original with `rwa prove api`. Use when asked to rewrite, migrate or port a Django or Python backend (or some of its endpoints) to Go.
---

# Django to Go

You port a running Django service to Go: `net/http` for the server, pgx for PostgreSQL, hand-written SQL. The
original keeps running as the reference; `rwa prove api` replays one request corpus against both and compares status,
headers, body, database rows, side effects (mail and webhooks) and the permission matrix. An endpoint is done when the
same requests return the same answers from both services and the rows and side effects are the same.

Status: experimental until a hosted CI run of the proof is on the ledger (see `proof/README.md`). The proof here was
measured on one application (the Django Ninja RealWorld backend with mail and webhook side effects, PostgreSQL, 19
routes). It does not cover the Django admin, Django REST framework serializers, CORS with an `Origin`, uploads,
background jobs or performance.

## Guardrails

- Do not change the original service. It is the reference, mistakes included.
- Commit `proof/PREREG.md` before any port file.
- Let `ServeMux` only match: register Django's URL patterns without a method, and answer 404, 405 and unclean paths
  yourself (`routing.01` to `routing.03`).
- Put Django's middleware headers in one middleware OUTSIDE the router (`headers.01`).
- pydantic does not run in Go: write each validation decision and message from the schemas (`ninja.*`); read the
  body whatever the `Content-Type` says (`ninja.01`); count characters, not bytes (`ninja.06`).
- Keep Django's schema, its reversed follower table and its missing transactions; start every answered slice as
  `[]T{}` (`data.*`).
- A bad token is Django's 500 page on a required route and an anonymous request on an optional one, never a 401
  (`auth.03`).

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the original, a tolerance or a waiver to get a pass (K2, K4).

1. **Inventory.** `config/urls.py` (the exception handlers), `config/settings.py` (`MIDDLEWARE`, hashers, mail), each
   app's `api.py`, `schemas.py` and `models.py` (`save()`, managers), and every call that sends mail or calls out
   (`pre-port.*`, `mappings/original.md`).
2. **Run the original** from its pinned commit with its own database, and keep its recorded answers.
3. **Scaffold**: the resolver and the pages (`routing.*`), the middleware (`headers.*`), the body reader and
   validators (`ninja.*`), the schema and the pool (`data.*`), passwords and tokens (`auth.*`), the side effects
   (`effects.*`), the Dockerfile (`build.*`).
4. **Port one view** in the original's order (`per-unit.*`).
5. **Compare.** `npx rewrite-anything prove api --config <config>`; `--no-probes --noise-runs 0` for a fast loop.
6. **Plant defects** one at a time and expect a finding; give every miss a reason (`proof/DEFECTS.md`).
7. **Report.** Keep the report, the board, the port log and the defect table with the port.

## Rules in this pack

Ids are short; the full id is `django-to-go/<id>`. Every file below starts with front matter (`when`, `level`,
`check`, `evidence`); see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (6) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (5) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (6) |
| [mappings/original.md](mappings/original.md) | plan, port, fix | routing, auth, errors, data, headers | `keep.*` (10) |
| [mappings/routing.md](mappings/routing.md) | scaffold, port, fix | global, routing, errors | `routing.*` (6) |
| [mappings/headers.md](mappings/headers.md) | port, fix | global, headers | `headers.*` (3) |
| [mappings/ninja.md](mappings/ninja.md) | port, fix | handlers, validation, serialization | `ninja.*` (7) |
| [mappings/auth.md](mappings/auth.md) | port, fix | auth | `auth.*` (4) |
| [mappings/data.md](mappings/data.md) | scaffold, port, fix | data, query | `data.*` (10) |
| [mappings/effects.md](mappings/effects.md) | port, fix | effects | `effects.*` (4) |
| [mappings/build.md](mappings/build.md) | scaffold, prove | global, build | `build.*` (3) |

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, not against production: the corpus writes, deletes
and sends mail. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow.
