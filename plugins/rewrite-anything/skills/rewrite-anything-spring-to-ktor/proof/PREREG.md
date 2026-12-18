# Pre-registration: spring-to-ktor

Written before any port file exists and committed on its own. After the port starts, sections above "Amendments" stay
as they are; changes go under "Amendments". Cards: `harness/contrib/pack/1-original.md` and
`harness/contrib/pack/2-prereg.md`.

## Application

- Repository: https://github.com/gothinkster/spring-boot-realworld-example-app
- Commit: ee17e31aafe733d98c4853c8b9a74d7f2f6c924a (the commit `packs/spring-to-nestjs`, `spring-to-go` and
  `spring-to-axum` prove)
- Licence: MIT, `LICENSE` at that commit
- What it is and who uses it: the reference Spring Boot implementation of the RealWorld (Conduit) API (Spring Boot 2.6,
  Spring Security, MyBatis, SQLite, JWT), 1,603 stars and 1,074 forks on GitHub (17 Dec 2026); a common template for
  Spring APIs
- Size: 19 REST endpoints (users, user, articles, feed, favorites, comments, profiles, tags); `/graphql` also exists
- Candidates you looked at and why you did not use them: the wanted entry names raeperd/realworld-springboot-java
  (MIT, JPA). Not taken for the first application: the original above already has a proven rig, corpus, config and
  three ports (NestJS, Go, Axum), so a Ktor port can be read side by side with them and its result means the same
  thing. raeperd's app is a good second application (another data layer: JPA instead of MyBatis).

## Proof kind and setup

- Kind: api (`harness/contrib/pack-api.md`)
- Original: built from its pinned commit with Gradle in Docker (Java 11), the same `rig/Dockerfile.old` as the three
  proven Spring proofs; its own SQLite file, created at start; a reset is a fresh file; no seed, no fixed clock
  (timestamp values are masked by the judge, their shape is kept).
- Port: Kotlin 2.5 on JDK 25, Ktor 3.6 (Netty engine) built with Gradle 9.9 in Docker; its own SQLite file with the
  original's Flyway DDL. Ktor's own plugins where they give Spring's answer: DefaultHeaders (Spring Security's header
  writers), Authentication with a provider for the original's token filter, IgnoreTrailingSlash, AutoHeadResponse.
  Where a stock plugin cannot give Spring's answer (the CORS plugin, read in its 3.6.3 source before this was written:
  it adds `Vary: Origin` only for a non-wildcard host, answers a refusal with an empty 403, refuses a preflight unless
  every requested header is allowed and answers its whole configured list), the port writes a small plugin with
  Ktor's plugin API and the port log says why.
- Data layer: **Exposed** (JetBrains' SQL library for Kotlin, the one Ktor's project generator offers) with its DSL
  over sqlite-jdbc, the driver the original uses. Exposed was checked first against the four ways the original's SQL
  must fail or order: an empty `<foreach>` (Exposed 1.6.2 `InListOps.kt` renders an empty `inList` as `FALSE`; the
  original fails with a SQL error and answers 500), an empty `<set>` (500 in the original), `limit` over joined rows
  with no `order by`, and tags inserted before the article in one transaction. The port keeps each of them on purpose
  in front of the DSL instead of sending raw SQL; if a run shows the DSL cannot keep one, the port log names it and
  that statement is sent as the mapper's SQL.
- JSON: Jackson (the original's own library) for reading and writing, with `UNWRAP_ROOT_VALUE`; bcrypt: jBCrypt (the
  code Spring Security's `BCrypt` is derived from); JWT: Auth0 java-jwt (the library under `ktor-server-auth-jwt`).
- Runner: a hosted GitHub ubuntu runner (workflow "API proof (hosted)").

## What will be compared

The same corpus as `examples/api-spring-to-axum`, imported and not copied: the RealWorld Bruno collection (its `/api`
prefix removed at fetch time), the 67 `flow/` requests of `examples/api-spring-to-nestjs` and the 11 `cors/` and 32
`edge/` requests of `examples/api-spring-to-go` through `examples/adapters/config-requests`, the generated probes, the
six logical tables and the access matrix of that config. Headers: the judge's default list since #502 (every header a
client acts on: caching, `vary`, CORS, browser protections, `allow`, `accept`, content-type parameters, cookies), plus
the names that config lists.

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| R1 | Register, login, current user, update user | Bruno `auth/*`, `flow/01-06b`, `edge/01-05`, `edge/17-24` | Bean Validation texts (422), bcrypt's 72-byte input, the plaintext password stored on update, the token echoed back, Jackson's number text and trailing input |
| R2 | Article create, read, update, delete, list, feed, pagination | Bruno `articles/*`, `feed/*`, `pagination/*`, `flow/07-30`, `edge/06-14`, `edge/25`, `edge/32` | HashSet tag order, the `id` and `cursor` keys, MyBatis row order, the empty `in ()` 500, Spring's int conversion, repeated parameters |
| R3 | Favorites, follows, profiles | Bruno `favorites/*`, `profiles/*`, `flow/14-17` | counts, `following`, 404 on unfollow without a relation |
| R4 | Comments | Bruno `comments/*`, `flow/19-22` | 201 and 204, the article author or the comment author may delete |
| R5 | Errors: signed out, bad token, wrong method, unknown route, invalid and missing bodies | Bruno `errors-*`, probes `auth-*`, `body-*`, `field-*`, `method-unsupported`, `unknown-route` | Spring Security answers 401 before routing; 400 and 415 with no body; Spring Boot's error JSON; 405 with `Allow` |
| R6 | What Tomcat and StrictHttpFirewall refuse | `edge/15-16`, `edge/26-31` | Tomcat's 400 page and the firewall's 401 come before every filter: no security headers, no `Vary` |
| R7 | CORS | `cors/01-11` | Spring's DefaultCorsProcessor: `Vary` on every answer, a preflight with a subset of allowed headers, `Invalid CORS request` refusals |
| R8 | Response headers | every response | Spring Security's defaults (`Cache-Control`, `Pragma`, `Expires: 0`, `X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`), `application/json` without a charset |
| R9 | Database after the run | six logical tables (users, articles, comments, follows, favorites, tags) | rows written, the plaintext password after an update, tag links, the rolled-back null tag |
| R10 | Access matrix | GET endpoints by anonymous, a second user, as written | no door opened |

## Pass criteria

- Every item of the report passes with the project's default thresholds (`failOn: any`).
- No waiver other than the one of the shared Spring config (`corpus-cascade-both-sides`: article creation without
  `tagList` fails on the original, so later requests use a placeholder on both sides); no new waiver, no new
  normalisation beyond that config's (`articles[].tagList` sorted).
- The noise floor (one extra run of the original) is measured and reported as it is.
- At least 12 planted defects with the shared runner (`scripts/api-proof/mutants.mjs`), each caught or missed with a
  reason. Written now, with the result predicted before any run:

| Defect | What it plants | Predicted |
|---|---|---|
| `ktor-cors-plugin` | Ktor's stock CORS plugin (any host, the six methods, the three headers, non-simple content types allowed) instead of the Spring-shaped one | caught (`vary`, `cors/03`, refusal bodies) |
| `default-headers-app-wide` | DefaultHeaders installed for the whole application, so Tomcat's 400 and the firewall's 401 also get the security headers | caught (`edge/26-30`) |
| `bad-token-401` | a bad or expired token answers 401, as Ktor's jwt provider challenges, instead of reading the request as anonymous | caught (`auth-garbage` probes on public GETs) |
| `bearer-scheme-only` | only `Bearer` is read from `Authorization` (Ktor's header parser), not any scheme as `split(" ")[1]` | caught (the corpus sends `Token`) |
| `json-charset` | JSON answered as `application/json; charset=UTF-8` (Ktor's Jackson converter) | caught (content-type parameters) |
| `gate-on-known-routes-only` | the security gate runs only on routes that exist, so an anonymous unknown route is 404 | caught (`unknown-route` probes) |
| `slash-stripped-before-gate` | the gate sees the path without its trailing slash, so `GET /tags/` is public | caught (`flow/55`) |
| `empty-in-list-false` | Exposed's `FALSE` for an empty `inList` is kept, so the feed with no article in the page answers 200 | caught |
| `tags-in-request-order` | tags stored in request order instead of `HashSet` order | caught |
| `password-hashed-on-update` | PUT /user hashes the new password (the original stores it as sent) | caught |
| `anonymous-favorites-count` | an anonymous reader gets the real `favoritesCount` of one article (the original answers 0) | caught |
| `comment-delete-any-user` | any signed-in user can delete any comment | caught |
| `415-without-accept` | the 415 answer leaves out `Accept: application/json, application/*+json` | caught (`accept` is compared since #502) |
| `error-page-with-message` | Spring Boot's error JSON gains a `message` key | caught |
| `updated-at-written` | PUT /articles/{slug} also writes `updated_at` (the original's mapper never does) | missed: timestamp values are masked and `updated_at` is not a column of the logical tables |
| `pagination-limit-cap` | a limit above 100 is not capped | missed: no request lists more than 100 articles |
| `instant-tostring` | timestamps written with `Instant.toString()`, which drops the fraction only when the millisecond is 0 | missed: the judge keeps a timestamp's shape, but a run rarely has a timestamp on a whole second |

- A hosted run on a GitHub runner, and the ledger run from `main` only when every item passes.

## Not compared

- `/graphql` and `/graphiql` (Netflix DGS): the port does not serve them and no request of the corpus uses them.
- Headers the judge leaves out by design (`Date`, `Server`, `Content-Length`, `Connection`, request ids); HSTS, which
  Spring writes on HTTPS only (the rig speaks HTTP).
- Load, latency, memory, start time; concurrent requests (the corpus is sequential).
- Methods other than GET in the access matrix (the shared config's setting).
- Another database engine: SQLite on both sides.

## Amendments

<!-- Empty until the port starts. Each change after that: date, what changed, why. Never change a criterion to fit a result. -->
