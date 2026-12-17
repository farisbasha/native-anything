---
when: phase=port|fix, mode=api
level: should
check: review
evidence: packs/express-to-go/proof/PORT-LOG.md
---
# Per unit

- per-unit.01 Read the route, its middleware, the controller and every model method it calls, in the order they run.
- per-unit.02 Port the statements in the same order, including the writes that happen before a throw.
- per-unit.03 For a value from the request, port what JavaScript does with each type it can be: string, number, boolean, null, array, object, missing.
- per-unit.04 Use the statement text the original sends for lists and for anything without an `ORDER BY`.
- per-unit.05 Run `go vet ./...`, `go test ./...`, then `rwa prove api` with `--no-probes --noise-runs 0`; fix one cause per run and log it.
- per-unit.06 Check the tables the endpoint writes and the access matrix row of the endpoint.
- per-unit.07 Add a request to your own config for every branch of the controller the shared corpus does not reach.
