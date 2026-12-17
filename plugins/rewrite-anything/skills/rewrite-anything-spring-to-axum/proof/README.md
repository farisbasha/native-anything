# Proof

Report: [proof-report.v0.json](../../../examples/api-spring-to-axum/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-spring-to-axum/results/report.html),
agent file `findings.json` next to them. Produced by the hosted workflow `API proof (hosted)` on a GitHub-hosted
ubuntu runner; the run is named in [examples/api-spring-to-axum/README.md](../../../examples/api-spring-to-axum/README.md).

Status: experimental until a run from `main` is on the proof ledger. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Result

Local run (a Mac, the original as a jar on JDK 17, the port's debug build, SQLite files on disk): 516 of 516 items
pass, 0 findings, noise floor 0 of 495 requests. Hosted run 49997814722: 516 of 516, noise floor 0 of 495. Planted
defects on hosted runners: 13 of 15 caught, 2 predicted misses ([DEFECTS.md](DEFECTS.md)).

## Not covered

- `/graphql` and `/graphiql`: not served by the port, not requested by the corpus.
- Headers outside the judge's set (status, content type, `www-authenticate`, `allow`, `location`), for example
  `Accept` on a 415.
- Jackson's coercion of a JSON float to a string field; the corpus sends integers only.
- Load, latency and concurrent requests (the corpus is sequential; the port runs one SQLite connection).
- The original on another database: only SQLite was compared.
