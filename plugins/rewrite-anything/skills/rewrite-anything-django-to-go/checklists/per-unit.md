---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-django-to-go/port/src/articles.go
---
# Per unit

- per-unit.01 Read the view, its schema, the model methods it calls (`save`, managers) and the helper it raises from.
- per-unit.02 Keep the order: authentication, body, lookup, permission, write, side effect, answer (`auth.03`, `ninja.05`).
- per-unit.03 Write each validation message as pydantic or the schema's validator writes it (`ninja.*`).
- per-unit.04 Keep the writes outside a transaction where the original has none, and inside `pool.Begin` where it has `atomic()` or the collector (`data.04`, `data.07`).
- per-unit.05 Run `rwa prove api` and fix one cause per run; write the cause and its rule in `proof/PORT-LOG.md`.
