# Proof

Report: [proof-report.v0.json](../../../examples/api-spring-to-ktor/results/proof-report.v0.json) (schema v0, check it
with `rwa report validate <file>`), board: [report.html](../../../examples/api-spring-to-ktor/results/report.html),
agent file `findings.json` next to them. Produced by the hosted workflow "API proof (hosted)" from `main` on a GitHub-hosted ubuntu runner, ledger run
[50390843678](https://github.com/farisbasha/rewrite-anything/actions/runs/50390843678) (entry
`spring-to-ktor/2026-12-18-50390843678` on the `proofs` branch, judge and port commit dd085bbd).

Status: computed from the proof ledger, never written here. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md).

## Result

652 of 652 items pass at the default thresholds (623 requests: 267 from the corpus, 356 generated probes; 6 database
tables; 23 access-matrix rows), 0 findings, one waiver (`corpus-cascade-both-sides`, 18 items, from the shared
Spring config). Noise floor: 0 of 623 requests differ between two runs of the original. The first judged run (PORT-LOG
entry 5, run 50374953342) gave the same numbers. The branch run before the merge (50380950462) and the ledger run from `main` gave the same numbers. Planted defects (hosted run 50380251331): 14 of 17 caught, the 3
misses predicted before any run ([DEFECTS.md](DEFECTS.md)).

## Not covered

- `/graphql` and `/graphiql`: not served by the port, not requested by the corpus.
- HSTS (Spring writes it on HTTPS only; the rig speaks HTTP); `Date`, `Server`, `Content-Length` and `Connection`,
  which the judge leaves out by design (the port sends `Server: Ktor/3.6.3`, the original no `Server`).
- Load, latency, memory, start time and concurrent requests: the corpus is sequential and the port runs one SQLite
  file through Exposed's default connection handling.
- Methods other than GET in the access matrix.
- Lists longer than 100 articles (the `limit` cap), a timestamp on a whole second (`.000`) and `updated_at` after an
  article update: invisible to this corpus (the three predicted misses of DEFECTS.md).
- Another database engine, JPA or Hibernate originals (this original uses MyBatis): a second application such as
  raeperd/realworld-springboot-java (JPA) would test the data rules again.
- Spring Boot 3 and Spring Security 6 originals: their default headers differ (`X-XSS-Protection: 0`); the headers
  rules are calibrated on Spring Security 5.6.
