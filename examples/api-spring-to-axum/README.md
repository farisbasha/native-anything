# Example: RealWorld (Conduit), Spring Boot 2.6 to Axum 0.8 (Rust)

A Rust port (Axum, Tokio, sqlx with SQLite) of the Spring Boot RealWorld backend, proven by `rwa prove api` **in this
repository's CI on a GitHub-hosted ubuntu runner**, against the original built from its pinned commit on Java 11.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Spring Boot 2.6.3 + MyBatis + SQLite (Java 11) | Axum 0.8 + Tokio + sqlx + SQLite (Rust 1.92), same schema and SQL | 516 of 516 (verdict `pass`) | 0 / 0 / 0 (18 waived, see below) | 0 of 495 requests differ between two runs of the original |

The report is [results/proof-report.v0.json](results/proof-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`. Hosted run 49997814722 on this
branch produced them. Pre-registration, port log and planted defects: [packs/spring-to-axum/proof](../../packs/spring-to-axum/proof).

## What is compared

The corpus, rig and pins of `examples/api-spring-to-nestjs`, unchanged: 157 requests of the RealWorld conformance
collection (its `/api` prefix removed, because the original serves at `/`), 67 `flow/` requests and 271 generated
probes, 495 requests per run; with 6 database tables and 15 access-matrix rows, 516 items. The waiver
`corpus-cascade-both-sides` (18 items) is the one of that config: the collection creates articles without `tagList`,
the original answers 500, so later requests use a placeholder slug or comment id on both sides.

## How the port was made

Spring's filters are tower layers around the router, on the raw path (`port/src/spring.rs`): the JWT filter and
Spring Security's rules (401 with no body before routing), OPTIONS, Spring Boot's error JSON, 405 with `Allow`.
Bodies are read with Jackson's root-unwrapping and coercion rules; Bean Validation messages are collected in the
validators' order. The data layer sends the MyBatis mapper SQL on the original's Flyway schema (`port/src/db.rs`), and
the Java helpers (`String.hashCode`, `HashSet` order, the slug regex) are tested against a JDK's output
(`port/src/java.rs`). The NestJS port of the same original was the map; every rule was rechecked against the original
itself. Where the pack was wrong or silent: [PORT-LOG](../../packs/spring-to-axum/proof/PORT-LOG.md).

## Can the proof fail?

15 planted porting mistakes, one at a time, on hosted runners: 13 caught, 2 missed as predicted (the `Accept`
header of a 415 and `updated_at`, neither compared). Table: [packs/spring-to-axum/proof/DEFECTS.md](../../packs/spring-to-axum/proof/DEFECTS.md).

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `spring-to-axum`; planted defects: "API seeded defects
(hosted)", `pair` = `api-spring-to-axum`. Locally, with Docker (bash 4: run it on Linux):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-spring-to-axum out
```

## Limits

One API shape, JSON only, SQLite on both sides, sequential requests, no load. Not compared: `/graphql`, headers
outside the judge's set (for example `Accept` on a 415), Jackson's coercion of a float to a string field. Nothing here
says Axum is faster or better than Spring Boot.

The Axum port is MIT licensed like the original (`port/LICENSE-original`, copyright Aisensiy).
