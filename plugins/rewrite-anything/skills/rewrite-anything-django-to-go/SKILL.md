---
name: rewrite-anything-django-to-go
description: Port a Django backend to Go one endpoint at a time and check each response against the original. Use when asked to rewrite, migrate or port a Django service (or some of its endpoints) to Go.
---

# Django to Go

Port a Django service to Go endpoint by endpoint, keeping the status codes, the JSON, the headers, the database rows
and the side effects the same, and prove it with `rwa prove api`. This pack is pre-registered on the Django Ninja
RealWorld original (Django 5.2, django-ninja, PostgreSQL, with mail and webhook side effects) and its port has not
started: it lists what the original does around and inside its views that a Go port must keep; the Go rules come from
the port log.

## Guardrails

- Do not change the original. It is the reference, mistakes included.
- An endpoint is done only when the same request returns the same status, body, headers, rows and side effects from
  both sides.
- Keep a `MAPPING.md` next to the port: every original file, the new file, every rule used.
- Write the requests down before the port (`proof/PREREG.md`), and do not change them after it starts.
- Keep the original's database schema: the port reads and writes Django's tables.

## Method

1. **Inventory.** List the URL patterns (`config/urls.py`, each app's `api.py`), the exception handlers, `MIDDLEWARE`
   in `config/settings.py`, the input schemas with their validators, the models' `save()` and managers, and every
   call that sends mail or calls out.
2. **Run the original once.** Build it from its pinned commit in Docker (`rig/Dockerfile.old` of the proof folder).
3. **Port what Django does around the views first** (`mappings/original.md`): URL resolution, the error pages and the
   middleware headers are most of what an unknown request sees.
4. **Port one endpoint.** Read the view and everything it calls, then use `mappings/`.
5. **Compare.** Run `rwa prove api`; fix the port, never the original.
6. **Report.** Keep the reports and the port log with the port.

## Rules in this pack

Ids are short; the full id is `django-to-go/<id>`. Cite them in your mapping rows. Every file below starts with front
matter (`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (3) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (4) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (4) |
| [mappings/original.md](mappings/original.md) | plan, port, fix | routing, auth, errors, data, headers | `keep.*` (10) |
