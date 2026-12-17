---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-rails-to-axum/port/src/routes.rs
---
# Per unit

- per-unit.01 Read the action, its `before_action` filters, `requires!` and `optional!`, the ability rule and the jbuilder partials it renders.
- per-unit.02 Keep the order: token lookup, `doorkeeper_authorize!`, the record lookup, `requires!`, the ability, the write, the view.
- per-unit.03 Write each callback of the write as SQL in the callbacks' order, with typed binds (`data.03`).
- per-unit.04 Run `rwa prove api` and fix one cause per run; write the cause and its rule in `proof/PORT-LOG.md`.
