---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-laravel-to-axum/port/src/handlers.rs
---
# Per unit

- per-unit.01 Read the route, its middleware, the controller method, its form request (`rules`, `prepareForValidation`, `validationData`), the policy and the resource.
- per-unit.02 Keep the order: `auth:api`, the form request, `firstOrFail`, `authorize`, writes, events, the resource (`routing.07`).
- per-unit.03 Write each message as `lang/en/validation.php` and the recorded answers show it (`valid.*`).
- per-unit.04 Send the logged SQL; keep the writes outside a transaction like the controllers (`data.*`).
- per-unit.05 Run `rwa prove api` and fix one cause per run; write the cause and its rule in `proof/PORT-LOG.md`.
