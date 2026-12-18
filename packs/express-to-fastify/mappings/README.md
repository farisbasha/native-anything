# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, a sample port, or an upstream doc.

| Mapping | What it covers | Evidence |
|---|---|---|
| [concepts.md](concepts.md) | Express constructs and their Fastify 5 equivalents: body parsing, routing options, hooks, errors, CORS | [port](../../../examples/api-express-to-fastify/port), [report](../../../examples/api-express-to-fastify/results/proof-report.v0.json), [Fastify docs](https://fastify.dev/docs/latest/Reference/ContentTypeParser/) |
| [behaviour-to-keep.md](behaviour-to-keep.md) | Quirks of the original that the port reproduces, with the finding that showed each | [first run](https://github.com/farisbasha/rewrite-anything/actions/runs/49630357298), [passing run](https://github.com/farisbasha/rewrite-anything/actions/runs/49631946247) |
| [headers.md](headers.md) | finalhandler's protection headers on the 404 page | [port](../../../examples/api-express-to-fastify/port/index.js), hosted re-judge run 50185308964 (#502) |
