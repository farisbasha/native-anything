---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: examples/api-express-to-fastify/results/parity-report.v0.json
---
# Before the port

- pre-port.01 The original builds from a pinned commit and runs in a container with its own database.
- pre-port.02 A request corpus exists (the service's collection, an OpenAPI file, or requests written for it) and the original
  answers it without crashing; requests it cannot answer are listed.
- pre-port.03 The same database engine and schema are available to the port (or the logical mapping is written for both sides).
- pre-port.04 You read the global behaviour of the original: body parsing, limits, CORS, 404 page, error handler.
- pre-port.05 The config has a `reset` command for each side that gives a fresh database in under a minute.
- pre-port.06 Keep the data layer when it runs outside Express (Sequelize, Prisma, Knex, TypeORM) and port only the HTTP layer; the rows then match by construction. Change the data layer in a second, separate port.
