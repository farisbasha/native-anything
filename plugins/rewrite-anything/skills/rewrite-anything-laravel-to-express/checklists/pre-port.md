---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/laravel-to-express/proof/parity-report.v0.json
---
# Before the port

- pre-port.01 The original runs in Docker with its own database and a fixed `APP_KEY`.
- pre-port.02 The queue driver is `sync`, or the sinks have a `settleMs` that covers the worker.
- pre-port.03 Mail host, mail port and webhook URL come from env variables on both sides.
- pre-port.04 The rate limit can be raised by env on both sides.
- pre-port.05 A reset command gives a fresh database in under 10 seconds.
- pre-port.06 The original's own tests pass, or the failing ones are listed.
- pre-port.07 A corpus exists (OpenAPI, Bruno, Postman or hand-written) and has at least one request per route.
- pre-port.08 The corpus has a request for each side-effect branch and a second role for the access matrix.
- pre-port.09 You know whether clients send `Accept: application/json`; the config sets `headers.Accept` to match.
- pre-port.10 Each logical table has one SELECT per side.
- pre-port.11 Use the same database schema first. The database diff is then exact and the new service can adopt the old data.
- pre-port.12 Point the replay at a throw-away database, not production: it sends writes and, with the access matrix, requests that delete.
