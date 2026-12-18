# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, a sample port, or an upstream doc.

| Mapping | What it covers | Evidence |
|---|---|---|
| [concepts.md](concepts.md) | Spring Boot constructs and their NestJS 11 equivalents: security gate, token filter, Jackson and validation rules, error mapping, MyBatis SQL | [port](../../../examples/api-spring-to-nestjs/port), [report](../../../examples/api-spring-to-nestjs/results/proof-report.v0.json), [Spring Security reference](https://docs.spring.io/spring-security/reference/5.6/servlet/exploits/firewall.html) |
| [behaviour-to-keep.md](behaviour-to-keep.md) | Quirks of the original that the port reproduces, with the request that showed each | [first run](https://github.com/farisbasha/rewrite-anything/actions/runs/49637033217) (447 of 473), [passing run](https://github.com/farisbasha/rewrite-anything/actions/runs/49642903752) (516 of 516) |
| [headers.md](headers.md) | Spring Security's header writers and CorsFilter's `Vary` | [port](../../../examples/api-spring-to-nestjs/port/src/spring-filters.ts), hosted re-judge run 50185308964 (#502) |
