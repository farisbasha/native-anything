---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: packs/express-to-go/proof/PORT-LOG.md
---
# Before the port

- pre-port.01 The original builds from a pinned commit in a container with its own Postgres and answers the corpus.
- pre-port.02 You have `pg_dump -s` of the schema the original created at start, and its statement log from one run.
- pre-port.03 You know the middleware order: CORS, body parser, routers, the catch-all, the error handler.
- pre-port.04 You listed the error texts the original answers with (`exchanges/old.jsonl`): JS TypeErrors, `JSON.parse`, the ORM, Postgres, jsonwebtoken, bcrypt.
- pre-port.05 If another proof of the same original exists, its requests are imported (`examples/adapters/config-requests`), not copied.
- pre-port.06 The Go module has `go.mod`, `go.sum`, `sqlc.yaml`, and the sqlc output is committed.
- pre-port.07 The port image downloads modules in their own layer, so a rebuild per seeded defect compiles only the changed package.
