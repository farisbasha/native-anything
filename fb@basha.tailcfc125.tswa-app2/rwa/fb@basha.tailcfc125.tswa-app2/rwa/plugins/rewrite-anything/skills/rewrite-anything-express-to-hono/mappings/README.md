# Mappings and their evidence

Every mapping in this pack points at evidence: a parity run, a sample port, or an upstream doc.

| Mapping | What it covers | Evidence |
|---|---|---|
| [concepts.md](concepts.md) | Express constructs and their Hono 4 equivalents: body parsing, routing options, middleware, context, errors, CORS | [port](../../../examples/api-express-to-hono/port), [report](../../../examples/api-express-to-hono/results/parity-report.v0.json), [Hono docs](https://hono.dev/docs/api/context) |
| [behaviour-to-keep.md](behaviour-to-keep.md) | Quirks of the original that the port reproduces, and the one it does not | [report](../../../examples/api-express-to-hono/results/parity-report.v0.json), [Express to Fastify findings](../../express-to-fastify/mappings/behaviour-to-keep.md) |
