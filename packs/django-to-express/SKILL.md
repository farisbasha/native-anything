---
name: rewrite-anything-django-to-express
description: Port a Django Ninja (or Django REST style) JSON API to Express (TypeScript) one endpoint group at a time and prove it matches with rwa parity api. Use when asked to rewrite, migrate or port a Django backend (or some of its routes) to Express or Node.
---

# Django to Express

Port a Django Ninja HTTP API to Express. The original keeps running as the reference. After every group of
endpoints you run `rwa parity api`: the same requests go to both services and the tool diffs the responses, the
database rows, the mails and webhooks, and who may call what. An endpoint group is done when the report shows no
counted finding for it, or every remaining difference is a waiver with a written reason.

## Guardrails

- Do not change the original. It is the reference. The only exception is a documented fixture patch that adds a
  side effect to a sample that had none (see `examples/README.md`).
- Copy behaviour first, quirks included: error wording, status codes, the HTML 404 and 500 pages Django sends
  outside the API handlers, the 500 on a bad token, the order of checks. Improve after the report is green and
  say so in `MAPPING.md`.
- Keep a `MAPPING.md` next to the new service: every original file, the new file, every decision (D1, D2 ...).
- Same database schema first, Django's table names included. It makes the database diff exact and lets the new
  service adopt the old data and the old sessions.
- Read what OLD prints, not what the code seems to say. Pydantic error keys, Ninja status handling and Django
  defaults surprise you. Send the request, then write the port.
- Never point the replay at production. It sends writes and, with the access matrix, requests that delete.
- A passing report only covers what the corpus reaches. Write what it does not cover (jobs, uploads, CORS,
  the admin site, `/docs`).

## Method

1. **Inventory.** Read `config/urls.py` (the `NinjaAPI`, its exception handlers, the routers), each app's
   `api.py`, `schemas.py` and `models.py`, then `config/settings.py` (middleware, auth, `JWT_*`, hashers, email).
   List models and their relations, signals and receivers, management commands, Celery tasks, and anything that
   sends mail or calls out. Run `rwa assess` for a first size estimate.
2. **Run the original once.** Start it in Docker with its own PostgreSQL, a fixed `SECRET_KEY`, `DEBUG` off,
   and mail and webhook URLs read from env. Write a `reset` command that empties the schema and recreates the
   container (`migrate` runs at start). Send a request for every route, then the failing ones: no body, bad JSON,
   a wrong type, a negative `limit`, a duplicate, a garbage token. Write down every status and body. Expect
   surprises: Ninja answers some of them with Django's HTML pages.
3. **Write the corpus and the config.** Start from the RealWorld Bruno collection or an OpenAPI file, add
   requests for every side-effect branch, add a second role for the access matrix, map each logical table to
   SQL on both sides, set `headers.Accept`. See `docs/api-mode.md`.
4. **Scaffold the Express service.** TypeScript, Express, Knex. Create config, database, migration
   (`mappings/django-orm-to-knex.md`), the error replies (`mappings/errors-and-serialisation.md`), body parsing
   and the validator (`mappings/validation-pydantic.md`), the auth function and password code
   (`mappings/auth-jwt-ninja.md`) before the first endpoint.
5. **Port one route group.** Read the Ninja operation, its schemas, the model methods and the helpers it
   calls. Write the handler with the same order of checks: auth, body and query validation, lookup, permission,
   write, side effect, response (`mappings/routing-and-ninja.md`). Port mail and webhooks with
   `mappings/side-effects.md`. Write unit tests with values produced by Django (a password hash, a token, a slug).
6. **Compare.** Run `rwa parity api --config <file>`. Read `findings.json`: `nextActions` first. Fix NEW, never
   OLD. Rebuild NEW and run again. Use `--no-probes --noise-runs 0` for the fast loop and the full run for the
   record.
7. **Waive on purpose.** A difference you choose to keep becomes a waiver with a reason in the config and a
   decision in `MAPPING.md`. Never waive a finding you do not understand.
8. **Attack the checker.** Plant a few defects in the port (wrong mail recipient, hard delete instead of soft
   delete, a missing permission check) and confirm the report catches them. Keep those reports.
9. **Report.** Commit the port, the config, `MAPPING.md` and the report. State the numbers, the residual
   differences and the limits.

See `checklists/` for the tickable lists and `mappings/README.md` for the rules and their evidence.
