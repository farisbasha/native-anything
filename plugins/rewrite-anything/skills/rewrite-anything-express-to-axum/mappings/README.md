# Mappings and their evidence

Every mapping in this pack points at evidence: the proof run, the sample port, or an upstream doc.

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | body parsing, path matching, the feed and slug overlap, 404 and 405, parameters, query, CORS | [port](../../../examples/api-express-to-axum/port/src/express.rs), [report](../../../examples/api-express-to-axum/results/proof-report.v0.json), [PORT-LOG](../../../examples/api-express-to-axum/PORT-LOG.md) |
| [errors.md](errors.md) | the error middleware and the JavaScript, library and database error texts | [port](../../../examples/api-express-to-axum/port/src/errors.rs), [V8 table](../../../examples/api-express-to-axum/port/src/testdata/v8json-cases.json) |
| [data.md](data.md) | Sequelize to sqlx: schema, literal WHERE values, counts, limit and offset, no transactions, timestamps | [port](../../../examples/api-express-to-axum/port/src/db.rs), [report](../../../examples/api-express-to-axum/results/proof-report.v0.json) |
| [json.md](json.md) | JavaScript values: `serde_json::Value`, truthiness, null, numbers, iteration, string functions | [port](../../../examples/api-express-to-axum/port/src/js.rs) |
| [auth.md](auth.md) | verifyToken, jsonwebtoken's check order, bcrypt | [port](../../../examples/api-express-to-axum/port/src/jwt.rs), [jsonwebtoken verify.js](https://github.com/auth0/node-jsonwebtoken/blob/v9.0.3/verify.js) |
| [build.md](build.md) | Dockerfile, build cache, startup, stack size | [Dockerfile](../../../examples/api-express-to-axum/rig/Dockerfile.new), [docs/api-proofs.md](../../../docs/api-proofs.md) |
| [behaviour-to-keep.md](behaviour-to-keep.md) | quirks of the original the port reproduces | [PORT-LOG](../../../examples/api-express-to-axum/PORT-LOG.md), [seeded defects](../../../examples/api-express-to-axum/results/mutants.json) |
