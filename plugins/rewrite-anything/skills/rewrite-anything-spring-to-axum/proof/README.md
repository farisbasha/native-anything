# Proof

Report: [proof-report.v0.json](../../../examples/api-spring-to-axum/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-spring-to-axum/results/report.html),
agent file `findings.json` next to them. Produced by the hosted workflow `API proof (hosted)` on a GitHub-hosted
ubuntu runner; the run is named in [examples/api-spring-to-axum/README.md](../../../examples/api-spring-to-axum/README.md).

Status: experimental until a run from `main` is on the proof ledger. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Result

Re-proven after the stricter header comparison (#502): the re-judge of that change (hosted run 50185308964)
failed this port on response headers (93 of 630 items passed); with the headers of
[mappings/headers.md](../mappings/headers.md), ledger run 50253406433 from `main` (entry `spring-to-axum/2026-12-18-50253406433`): 630 of 630.

Local runs (a Mac, the original as a jar on JDK 17, the port's debug build) gave the same: 630 of 630. Hosted run 50009504769: 630 of 630, noise floor 0 of 601. Planted
defects (hosted run 50011755296): 13 of 15 caught, 2 predicted misses ([DEFECTS.md](DEFECTS.md)).

## Not covered

- `/graphql` and `/graphiql`: not served by the port, not requested by the corpus.
- CORS requests with an `Origin` and preflights: the corpus sends none (the port's CORS filter is ported, not proven).
- Load, latency and concurrent requests (the corpus is sequential; the port runs one SQLite connection).
- The original on another database: only SQLite was compared.
