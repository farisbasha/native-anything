# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, a sample port, or an upstream doc.

| Mapping | What it covers | Evidence |
|---|---|---|
| [concepts.md](concepts.md) | Express constructs and their NestJS 11 equivalents: body parser, prefix, status codes, guard, exception filter, 404 pages, CORS | [port](../../../examples/api-express-to-nestjs/port), [report](../../../examples/api-express-to-nestjs/results/proof-report.v0.json), [NestJS controllers](https://docs.nestjs.com/controllers), [guards](https://docs.nestjs.com/guards), [exception filters](https://docs.nestjs.com/exception-filters) |
| [headers.md](headers.md) | finalhandler's protection headers on the 404 page | [port](../../../examples/api-express-to-nestjs/port/src/common/all-exceptions.filter.ts), hosted re-judge run 50185308964 (#502) |
