# Example: RealWorld (Conduit), Spring Boot 2.6 to Ktor 3.6 (Kotlin)

A Kotlin port (Ktor on Netty, Exposed over sqlite-jdbc, Jackson) of the Spring Boot RealWorld backend, proven by
`rwa prove api` **in this repository's CI on a GitHub-hosted ubuntu runner**, against the original built from its
pinned commit on Java 11.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Spring Boot 2.6.3 + Spring Security + MyBatis + SQLite (Java 11) | Ktor 3.6.3 + Exposed 1.6.2 + sqlite-jdbc + Jackson (Kotlin 2.5, JDK 25), same schema | 652 of 652 (verdict `pass`) | 0 / 0 / 0 (one waiver, below) | 0 of 623 requests differ between two runs of the original |

Ledger run [50390843678](https://github.com/farisbasha/rewrite-anything/actions/runs/50390843678) from `main` (commit
dd085bbd, entry `spring-to-ktor/2026-12-18-50390843678` on the `proofs` branch): 267 requests and 356 generated probes
per side (623), 6 database tables and 23 access-matrix rows; 18 items carry the waiver. The branch run before the merge
([50380950462](https://github.com/farisbasha/rewrite-anything/actions/runs/50380950462)) gave the same numbers. The report is [results/proof-report.v0.json](results/proof-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`, the planted defects
`results/mutants.json`. Pre-registration, port log and defect table: [packs/spring-to-ktor/proof](../../packs/spring-to-ktor/proof).

## What is compared

The corpus of `examples/api-spring-to-axum`, all imported, none copied: the RealWorld conformance collection (its
`/api` prefix removed at fetch time, because the original serves at `/`), the `flow/` requests of
`examples/api-spring-to-nestjs` and the `edge/` and `cors/` requests of `examples/api-spring-to-go`, read with
`examples/adapters/config-requests`; the generated probes; six logical tables read from each side's SQLite file; an
access matrix by three roles. Every header a client acts on is compared (the judge's default list since #502), plus
the names the config lists. **GraphQL is outside the proof boundary** (the original also serves `/graphql` through
Netflix DGS; no request touches it).

## How the port was made

Ktor's own plugins where they give Spring's answer, a small plugin of the port where they do not
([packs/spring-to-ktor/mappings](../../packs/spring-to-ktor/mappings)):

- Tomcat's 400 page and StrictHttpFirewall's 401 in the Setup phase, before routing (`port/src/main/kotlin/realworld/Spring.kt`).
- Spring Security's six default headers with **DefaultHeaders**, installed inside `routing {}` so the firewall's
  answers do not get them; DefaultHeaders adds a header only when the answer has none, Spring's own rule.
- Spring Security's CorsFilter as a route-scoped plugin of the port: Ktor's **CORS** plugin answers a preflight and a
  refusal differently (`packs/spring-to-ktor/mappings/headers.md`); the planted defect `ktor-cors-plugin` shows by how much.
- `JwtTokenFilter` as a provider of Ktor's **Authentication** plugin that never records a failure, all routes in
  `authenticate("spring", strategy = Optional)`, and Spring Security's URL rules on the **AuthenticationChecked** hook.
- **IgnoreTrailingSlash** and **AutoHeadResponse** for Spring MVC's matching; a catch-all route inside the same
  `authenticate` block for 404, 405 with `Allow` and OPTIONS.
- Jackson itself, configured like Spring Boot, reads the bodies (`UNWRAP_ROOT_VALUE`, `@JsonRootName`) and writes
  `application/json` without a charset.
- The data layer is **Exposed**'s DSL on the original's own DDL, with the places MyBatis renders differently kept by
  hand: an empty `<foreach>` fails (Exposed would say `FALSE`), an empty `<set>` fails, `<where>` drops a leading
  `AND`, the feed's `limit` counts joined rows. Why Exposed: it is JetBrains' SQL library for Kotlin and the one
  Ktor's project generator offers, and its DSL keeps the mapper's joins visible statement by statement.

The first judged run matched (PORT-LOG entry 5). One waiver, `corpus-cascade-both-sides`, and one normalisation
(`articles[].tagList` sorted), both from the shared Spring config for the same causes as in api-spring-to-nestjs.

## Planted defects

Hosted run [50380251331](https://github.com/farisbasha/rewrite-anything/actions/runs/50380251331) (workflow "API seeded defects (hosted)", `rwa prove api --noise-runs 0` per defect, probes on): the unmodified port first (no finding), then one planted defect at a time from [rig/mutants.json](rig/mutants.json). **14 of 17 caught**, every result as its table and the pre-registration predicted. Table with reasons: [packs/spring-to-ktor/proof/DEFECTS.md](../../packs/spring-to-ktor/proof/DEFECTS.md).

| defect | caught | first finding, or why it is missed |
|---|---|---|
| `ktor-cors-plugin` | yes | OPTIONS /user returns 403 on ktor; spring returns 200 |
| `default-headers-app-wide` | yes | GET /articles//comments: header x-content-type-options is "nosniff" on ktor, "(absent)" on spring |
| `bad-token-401` | yes | GET /articles/{{slug}}/comments (Authorization is a malformed token) returns 401 on ktor; spring returns 200 |
| `bearer-scheme-only` | yes | articles: 3 row(s) stored by spring are not stored by ktor after the same requests |
| `json-charset` | yes | POST /users: content type parameters are "charset=utf-8" on ktor, "(none)" on spring |
| `gate-on-known-routes-only` | yes | DELETE /users (DELETE on a POST route) returns 405 on ktor; spring returns 401 |
| `slash-stripped-before-gate` | yes | GET /tags/ anonymously: spring denied (401), ktor allowed (200) - NEW OPENED A DOOR |
| `empty-in-list-false` | yes | GET /articles/feed returns 200 on ktor; spring returns 500 |
| `tags-in-request-order` | yes | GET /tags: value of `tags[3]`, `tags[4]`, `tags[5]`, `tags[6]`, `tags[7]`, `tags[9]` (+1) differs |
| `password-hashed-on-update` | yes | POST /users/login returns 200 on ktor; spring returns 422 |
| `anonymous-favorites-count` | yes | GET /articles/{{slug}}: value of `article.favoritesCount` differs |
| `comment-delete-any-user` | yes | DELETE /articles/{{slug}}/comments/{{cid}} returns 204 on ktor; spring returns 403 |
| `415-without-accept` | yes | POST /users: header accept is "(absent)" on ktor, "application/*+json, application/json" on spring |
| `error-page-with-message` | yes | GET /articles/{{slug}}: error body shape differs (status 404) |
| `updated-at-written` | no | The judge masks timestamp values (it keeps their shape, which this patch does not change), and updated_at is not a column of the logical tables. |
| `pagination-limit-cap` | no | Too few rows: no request of the corpus lists more than 100 articles, so a cap of 100 and no cap give the same answer. |
| `instant-tostring` | no | The judge keeps a timestamp's shape, but Instant.toString() differs from the original only on a whole second (about 1 timestamp in 1000), which a run rarely writes. |

## Reproduce it

In CI: Actions, "API proof (hosted)", `pair` = `api-spring-to-ktor`; planted defects: "API seeded defects (hosted)",
`pair` = `api-spring-to-ktor`, `rwa_args` = `--noise-runs 0`. Locally, with Docker, Node 20 or newer, git, curl and
bash 4 (see [docs/api-proofs.md](../../docs/api-proofs.md)):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-spring-to-ktor out     # report, findings, board, logs in ./out
node scripts/api-proof/mutants.mjs examples/api-spring-to-ktor --rwa-args "--noise-runs 0"
```

Containers and images are named `rwa-sk-*`; the host ports are 18311 (original) and 18312 (port). The port image is
built with Gradle 9.9 on JDK 25 (`rig/Dockerfile.new`); the dependency layer depends on the build script only.

## Limits and licences

REST and JSON only, no GraphQL; one database engine (SQLite) on both sides; no side effects (the original sends no
mail); the access matrix ran `GET` endpoints only; no load, latency or concurrency. Three planted defects are invisible
to this corpus by design (masked timestamps, no list longer than 100). Nothing here says Ktor is better or worse than
Spring Boot. The port is MIT licensed like the original (`port/LICENSE-original`, copyright Aisensiy); the schema is the
original's, the code is new.
