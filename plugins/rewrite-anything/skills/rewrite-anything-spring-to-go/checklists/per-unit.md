---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-spring-to-go/port/src/handlers.go
---
# Per unit

- per-unit.01 Read the controller method, the validation annotations of its parameter class, the service it calls and the mapper
  SQL behind it.
- per-unit.02 Port the method with the statements in the same order: body binding and validation run before the 404 lookup.
- per-unit.03 Put a static statement in `queries.sql` with the mapper's SQL as written; build a dynamic one in `mapper.go`.
- per-unit.04 Give every response field a `json` tag, a pointer when it can be `null`, and `[]T{}` for lists.
- per-unit.05 Return an `*HTTPFail` for every answer Spring makes without a body or with its error page; never `http.Error`.
- per-unit.06 Run `go vet ./...` and `go test ./...`, then `rwa prove api` with `--no-probes --noise-runs 0`, and fix one cause per run.
- per-unit.07 Check the database tables the endpoint writes: rows equal on both sides.
- per-unit.08 Check the access matrix row of the endpoint: no door opened.
- per-unit.09 Note every rule you used in `MAPPING.md`, with its full id (`spring-to-go/json.03`).
