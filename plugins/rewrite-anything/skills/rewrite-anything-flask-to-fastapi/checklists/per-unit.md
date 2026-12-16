---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-flask-to-fastapi/results/parity-report.v0.json
---
# Per unit

- per-unit.01 Read the view, its decorators in order, the marshmallow schema (`pre_load`, `post_dump`) and the model methods it calls.
- per-unit.02 Port the handler with the statements in the same order, including the ones that look like mistakes.
- per-unit.03 Run `rwa parity api` and fix one cause per run.
- per-unit.04 Note every rule you used in `MAPPING.md`.
- per-unit.05 Check the table the endpoint writes: rows equal on both sides.
- per-unit.06 Check the access matrix row of the endpoint: no door opened.
- per-unit.07 Reproduce Flask's error answers: Werkzeug HTML pages for 404, 405 and 500, bare 422 pages from marshmallow or webargs, flask-jwt-extended `{"msg": ...}` bodies, an unhandled exception for a missing row. FastAPI's defaults (`{"detail": ...}`, 422 for body problems, redirect on a trailing slash) all differ; a change goes under `intended_differences` (kernel K6).
