---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-flask-to-axum/port/src/handlers.rs
---
# Per unit

- per-unit.01 Read the view, its decorators, its schema with the `pre_load` hook, and the model methods it calls.
- per-unit.02 Keep the decorator order: the token check, then `use_kwargs`, then the view's own lookups and writes.
- per-unit.03 Fail where Python fails: a missing argument, `.delete()` on None, an unhandled `IntegrityError` are the 500 page (`marsh.05`, `data.08`).
- per-unit.04 Send the logged SQL as it is; change a statement only with a run that shows why (`data.03`).
- per-unit.05 Run `rwa prove api` and fix one cause per run; write the cause and its rule in `proof/PORT-LOG.md`.
