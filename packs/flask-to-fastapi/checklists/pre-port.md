---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: examples/api-flask-to-fastapi/results/parity-report.v0.json
---
# Before the port

- pre-port.01 The original builds from a pinned commit and runs in a container with its own database (patch the dependency set, not the code).
- pre-port.02 A request corpus exists (collection, OpenAPI file, or requests written for it) and the requests the original cannot
  answer are listed; write `flow/` requests it accepts for the same endpoints.
- pre-port.03 The same schema is available to the port (same table and column names) or the logical mapping is written for both sides.
- pre-port.04 You read the global behaviour of the original: error handlers, `strict_slashes`, CORS, JWT config, the 404 and 405 pages.
- pre-port.05 The config has a `reset` command for each side that gives a fresh database in under a minute.
- pre-port.06 Keep the schema: the same table and column names, types and constraints, so the logical database mapping reads the same on both sides. Port the HTTP layer first; change the data layer in a second port.
