---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-spring-to-axum/port/src/handlers.rs
---
# Per unit

- per-unit.01 Read the controller, its `@Valid` parameter class with every validator, the command or query service and the mapper XML.
- per-unit.02 Keep the order: body reading (400, 415), Bean Validation (422), lookup (404), permission (403), write, read back.
- per-unit.03 Read the body with the root and coercion rules of Jackson (`java.03`, `java.04`).
- per-unit.04 Answer every getter of the data class, also the ones the RealWorld spec does not name (`java.08`).
- per-unit.05 Run `rwa prove api` and fix one cause per run; note the cause and the rule in `proof/PORT-LOG.md`.
