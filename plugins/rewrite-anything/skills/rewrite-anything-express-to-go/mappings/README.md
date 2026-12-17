# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, a port log entry, a file of the port or an upstream page.

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | Express 5 routing, cors(), the body parser's place, the token middleware, jsonwebtoken, the error handler, on `net/http` | [port](../../../examples/api-express-to-go/port/src/main.go), [port log](../proof/PORT-LOG.md) entry 8, [report](../../../examples/api-express-to-go/results/proof-report.v0.json) |
| [runtime.md](runtime.md) | The JavaScript behaviour behind the original's answers: JSON.parse and body-parser texts, TypeErrors, truthiness, parseInt, JSON.stringify, bcrypt | [unit tests](../../../examples/api-express-to-go/port/src/jsonparse_test.go), [port log](../proof/PORT-LOG.md) entries 3 and 6, [report](../../../examples/api-express-to-go/results/proof-report.v0.json) |
| [data.md](data.md) | Sequelize to pgx and sqlc: schema, logged statements, literals, LIMIT/OFFSET, counts, create versus save, clock | [queries.sql](../../../examples/api-express-to-go/port/src/store/queries.sql), [port log](../proof/PORT-LOG.md) entries 1, 2, 4, 8, 10, [report](../../../examples/api-express-to-go/results/proof-report.v0.json) |
