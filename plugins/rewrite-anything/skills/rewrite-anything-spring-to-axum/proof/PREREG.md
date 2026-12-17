# Pre-registration: spring-to-axum

Written before any port file was committed and committed on its own. Honest note: two helper files of the port
(`port/Cargo.toml`, `port/src/java.rs`: Java hash order, slug, int conversion, e-mail check) were drafted in the
working tree before this file and are committed after it. No port had been built or run against anything when this
was written.

## Application

- Repository: https://github.com/gothinkster/spring-boot-realworld-example-app
- Commit: ee17e31aafe733d98c4853c8b9a74d7f2f6c924a (the commit `packs/spring-to-nestjs` proves)
- Licence: MIT, `LICENSE` at that commit
- What it is and who uses it: the reference Spring Boot implementation of the RealWorld (Conduit) API (Spring Boot 2.6,
  MyBatis, SQLite, Spring Security, JWT), 1,603 stars and 1,074 forks on GitHub (17 Dec 2026); a common template for Spring APIs
- Size: 19 REST endpoints (users, user, articles, feed, favorites, comments, profiles, tags); `/graphql` also exists
- Candidates you looked at and why you did not use them: none new; the owner asked for this original so the
  Spring-to-NestJS proof's corpus and rig can be reused, which lets the two ports be read side by side

## Proof kind and setup

- Kind: api (`harness/contrib/pack-api.md`)
- Setup: the original is built from its pinned commit with Gradle in Docker (Java 11), each side has its own SQLite file
  created by the service at start, reset is a fresh file; no seed, no fixed clock (timestamps are masked by the judge);
  the port is Rust (Axum 0.8, Tokio, sqlx with SQLite) built in Docker; hosted GitHub runner

## What will be compared

The corpus of `examples/api-spring-to-nestjs` unchanged (the RealWorld Bruno collection with its `/api` prefix
removed, the 67 `flow/` requests, the generated probes), the six logical tables and the access matrix of that config.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| R1 | Register, login, current user, update user | Bruno `auth/*`, `flow/01-06b` | Bean validation texts (422), plaintext password on update, token echo |
| R2 | Article create, read, update, delete, list, feed, pagination | Bruno `articles/*`, `feed/*`, `pagination/*`, `flow/07-30` | HashSet tag order, `id` and `cursor` keys, MyBatis SQL row order, limit clamping |
| R3 | Favorites, follows, profiles | Bruno `favorites/*`, `profiles/*`, `flow/14-17` | counts, `following`, 404 on unfollow without relation |
| R4 | Comments | Bruno `comments/*`, `flow/19-22` | 201 and 204, permission of article author or comment author |
| R5 | Errors: signed out, bad token, wrong method, unknown route, invalid and missing bodies | Bruno `errors-*`, probes `auth-*`, `body-*`, `field-*`, `method-unsupported`, `unknown-route` | Spring Security answers 401 before routing, 400 and 415 with no body, Spring Boot's error JSON, 405 with `Allow` |
| R6 | Database after the run | six logical tables (users, articles, comments, follows, favorites, tags) | rows written, plaintext password after update, tag links |
| R7 | Access matrix | GET endpoints by anonymous, a second user, as written | no door opened |

## Pass criteria

- Every item of the report passes with the project's default thresholds (`failOn: any`).
- No waiver other than the one already in the Spring-to-NestJS config (`corpus-cascade-both-sides`: article creation
  without `tagList` fails on the original, so later requests use a placeholder on both sides); no new waiver.
- The noise floor (one extra run of the original) is measured and reported as it is.
- At least 12 planted defects with the shared runner (`scripts/api-proof/mutants.mjs`), each caught or missed with a reason.
- A hosted run on a GitHub runner, and the ledger run from `main` only when every request passes.

## Not compared

- `/graphql` and `/graphiql` (Netflix DGS): the port does not serve them and no request of the corpus uses them.
- Headers other than status, content type, `www-authenticate`, `allow` and `location` (the judge's set).
- Load, latency, memory; concurrent requests (the corpus is sequential).
- Jackson's coercion of a JSON float to a string field (`1.0`): the corpus sends integers only.

## Amendments

- 17 Dec, after the first hosted pass (516 of 516): the Go lane proved the same original with 43 more requests
  (`edge/`, `cors/` in `examples/api-spring-to-go/spring-vs-go.api.json`) that reach Spring Security's firewall,
  Tomcat's error page, Jackson's tolerance of trailing text, bcrypt's 72-byte limit and CORS, and its config also
  compares `vary` and the CORS response headers. This proof now imports the shared `flow/` requests and those 43 with
  `examples/adapters/config-requests` (no copy) and compares the same header list. Why: the first corpus never sent
  these cases, so a pass on it said nothing about them. The pass criteria above are unchanged.
- 17 Dec, same change: the line "Jackson's coercion of a JSON float to a string field" under Not compared no longer
  holds: the imported `edge/17` and `edge/18` send `1.50` and `1E2`, and they are compared.
