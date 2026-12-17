---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-express-to-axum/port/src/handlers.rs
---
# Per unit

- per-unit.01 Read the original handler, its route middleware and every helper and model hook it calls.
- per-unit.02 Port the statements in the original order: which value is read first decides which error a bad request gets (`errors.02`).
- per-unit.03 Read request values as `serde_json::Value` and test them with JavaScript's rules (`json.01`, `json.02`).
- per-unit.04 Write the queries the ORM sent, with WHERE values as the ORM wrote them (`data.02`, `data.03`).
- per-unit.05 Keep the writes and their order; add no transaction the original lacks (`data.07`).
- per-unit.06 Run `rwa prove api` (`--no-probes --noise-runs 0` while fixing) and fix one cause per run, then the full run.
- per-unit.07 Note every rule you used, and every place the pack was wrong or silent, in the port log.
