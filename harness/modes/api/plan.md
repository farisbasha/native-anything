---
when: phase=plan, mode=api
---
# API mode: plan

## api.plan.01 Group endpoints by handler file
- level: must
- check: G4

One unit per resource and verb family that share a handler file, such as `articles-read` (GET list and GET by slug). Set `kind: endpoint-group` and `"proof": {"items": ["articles/*"]}` (the corpus items of the unit).
Do: `articles-read`, `articles-write`, `auth`.
Don't: one unit per HTTP method across the whole API.
Why: a failing unit should point at one file.

## api.plan.02 Port the global behaviour as the first unit
- level: must
- check: `rwa validate .rewrite-anything/plan.json` exits 0

Add a unit `global` (parsers, error handler, not-found handler, CORS) and make every other unit depend on it.
Do: `"depends_on": ["global"]`.
Don't: port endpoints before the error handler.
Why: a wrong error shape fails every endpoint at once.

## api.plan.03 Keep the data layer when it is not tied to the framework
- level: should
- check: review

When the original uses an ORM or query layer that runs outside the framework, keep it and port only the HTTP layer. Put a data layer change in a second migration.

## api.plan.04 List what the corpus cannot reach
- level: should
- check: review

Put streaming, uploads, websockets, background jobs and load under `out_of_scope` with a reason.
