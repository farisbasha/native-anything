# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, a sample port, or an upstream doc.

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | Spring MVC routing, the Spring Security gate and the CORS filter on `net/http` | [port](../../../examples/api-spring-to-go/port), [report](../../../examples/api-spring-to-go/results/proof-report.v0.json), [ServeMux docs](https://pkg.go.dev/net/http#ServeMux) |
| [json.md](json.md) | Jackson output on `encoding/json`: names, null, lists, time formats, media type, numbers | [port](../../../examples/api-spring-to-go/port/src/queries.go), [report](../../../examples/api-spring-to-go/results/proof-report.v0.json) |
| [requests.md](requests.md) | `@RequestBody`, Bean Validation, query parameters, pagination, JWT, bcrypt | [port](../../../examples/api-spring-to-go/port/src/http.go), [unit tests](../../../examples/api-spring-to-go/port/src/java_test.go), [report](../../../examples/api-spring-to-go/results/proof-report.v0.json) |
| [data.md](data.md) | MyBatis to sqlc and `database/sql`, transactions, SQLite | [queries.sql](../../../examples/api-spring-to-go/port/src/store/queries.sql), [sqlc docs](https://docs.sqlc.dev/en/stable/reference/config.html), [report](../../../examples/api-spring-to-go/results/proof-report.v0.json) |
| [behaviour-to-keep.md](behaviour-to-keep.md) | Quirks of the original and where the Go port keeps each | [first hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/49971152047) (516 of 516) |
| [port-log.md](port-log.md) | What happened during the port, run by run, and the rule each step became | [run 49975180085](https://github.com/farisbasha/rewrite-anything/actions/runs/49975180085), [run 49977087042](https://github.com/farisbasha/rewrite-anything/actions/runs/49977087042) |
| [headers.md](headers.md) | Spring Security's header writers, Tomcat's `Content-Language` | [port](../../../examples/api-spring-to-go/port/src/headers.go), hosted re-judge run 50185308964 (#502) |
