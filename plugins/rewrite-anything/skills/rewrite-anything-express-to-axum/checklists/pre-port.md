---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: examples/api-express-to-axum/PORT-LOG.md
---
# Before the port

- pre-port.01 The original builds from a pinned commit and runs in a container with its own database.
- pre-port.02 A request corpus exists and the original answers it; requests it cannot answer are listed.
- pre-port.03 You ran the original once with the whole corpus and the probes and kept `exchanges/old.jsonl`: it is the table every handler is written against (status, content type, body, the 500 texts).
- pre-port.04 You turned on the ORM's query log (Sequelize `logging`) for that run and kept one SQL per query shape (`data.02`, `data.04`).
- pre-port.05 You took the schema with `pg_dump --schema-only` from the original's database (`data.01`).
- pre-port.06 You listed the global behaviour: body parser and its limit, CORS, path matching, the 404 handler, the error handler (`routing.*`, `errors.01`).
- pre-port.07 You listed the libraries whose error texts reach answers (jsonwebtoken, bcrypt, the JSON parser) and how to call each with bad input on this machine (`errors.03`).
