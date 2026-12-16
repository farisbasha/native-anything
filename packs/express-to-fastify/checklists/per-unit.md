---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-express-to-fastify/results/parity-report.v0.json
---
# Per unit

- per-unit.01 Read the original handler and everything it calls, including middleware and model hooks.
- per-unit.02 Port the handler with the statements in the same order.
- per-unit.03 Run `rwa parity api` and fix one cause per run.
- per-unit.04 Note every rule you used in `MAPPING.md`.
- per-unit.05 Check the database table the endpoint writes: rows equal on both sides.
- per-unit.06 Check the access matrix row of the endpoint: no door opened.
- per-unit.07 Where Express is lax (accepts any content type, answers 500 with the error message, returns its own 404 page), reproduce it. A stricter Fastify answer goes under `intended_differences` (kernel K6).
