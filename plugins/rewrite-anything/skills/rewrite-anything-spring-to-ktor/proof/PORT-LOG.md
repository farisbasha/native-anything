# Port log: spring-to-ktor

Written while porting. Each entry: what happened, the evidence, what was done. Every build and run below is a hosted
GitHub run named by its id; nothing was built or run on a maintainer's machine (the Mac and the Linux box were at
their disk floors).

## What I read

- The original at its pin: `WebSecurityConfig`, `JwtTokenFilter`, `DefaultJwtService`, `CustomizeExceptionHandler`,
  `ErrorResourceSerializer`, `JacksonCustomizations`, the `api/*Api.java` controllers, the param classes and their
  validators, the command and query services, the MyBatis mappers (`src/main/resources/mapper/*.xml`),
  `V1__create_tables.sql`, `application.properties`.
- The three proven ports of the same original: `examples/api-spring-to-go/port/src` (the map for the order of
  checks, the firewall, CORS and the body reader), `examples/api-spring-to-axum` and its pack (`routing.*`, `java.*`,
  `data.*`, `headers.md`), `packs/spring-to-nestjs`.
- Ktor 3.6.3 sources: `DefaultHeaders.kt`, `cors/CORS.kt` and `CORSUtils.kt`, `AuthenticationInterceptors.kt`,
  `AuthenticationPlan.kt`, `DynamicProviderConfig.kt`, `AutoHeadResponse.kt`, `IgnoreTrailingSlash.kt`.
- Exposed 1.6.2 sources: `InListOps.kt`, `Queries.kt`, `Query.kt`, `Transactions.kt`, `Database.kt`.
- `docs/api-proofs.md`, the header comparison of #502 and the `Expires` rule of #645 (an invalid `Expires` such as
  Spring's `0` counts as "already expired", so both sides compare equal without a `Date` reference).

## Log

1. **Ktor's plugins, read before the port.** DefaultHeaders adds a header only when the answer has none, the rule of
   Spring's HeaderWriterFilter, so it carries the six security headers; it is route-scoped, so installed inside
   `routing {}` it never touches the firewall's 401 and Tomcat's 400, which are answered in the Setup phase. Ktor's
   CORS plugin cannot give DefaultCorsProcessor's answers: it adds `Vary: Origin` only when the host list has no `*`,
   refuses with an empty 403, refuses a preflight unless every requested header is allowed (`cors/03` asks for one
   allowed and one other header, which Spring accepts) and answers its whole sorted header list. The port has its own
   route-scoped plugin for CORS; the stock plugin is a planted defect. Ktor's `jwt` provider records a bad token as
   an error, and `AuthenticationStrategy.Optional` lets a call through only without errors
   (`AuthenticationPlan.kt`: `plan.allowsAnonymous && context.hasNoInvalidCredentials`), so the port registers a
   provider that never records one. Rules `routing.01`, `auth.01`, `auth.02`, `headers.01`, `headers.02`.
2. **Exposed renders an empty `inList` as `FALSE`** (`InListOps.kt`), where MyBatis renders nothing and the original
   fails with a SQL error. The feed of a user whose followed authors have no article in the page is a 500 in the
   original (the Axum lane found it, its PORT-LOG entry 3). The port checks each list before `inList`. Rule `data.02`.
3. **The first hosted build failed with no compiler output** (run 50371329850): the rig copied from the Axum proof
   built with `docker buildx build -q`, which hides the build log. `--progress=plain` showed it. Not a rule: the
   rig's own flag.
4. **Five compile errors, one cause** (run 50373209335): `Unresolved reference 'isHandled'` and `'call'`. In Ktor 3
   both are extension properties in `io.ktor.server.application` (`PipelineCall.kt`), not members. Imports fixed;
   the next build passed. Rule `build.02`.
5. **First judged run: 652 of 652, noise floor 0 of 623** (run 50374953342, judge = port = 929e2ef1, before the
   rebase on `main`). Checked by hand that the comparison was not empty: `cors/03` answers
   `Access-Control-Allow-Headers: Content-Type` on both sides, `cors/09` `Invalid CORS request` on both, `edge/26`
   a 401 with no header on both, `edge/18` stores the username `1E2` on both. What made the first run match: the
   order of checks taken from the Go port, and Jackson itself reading the bodies (`1E2`, trailing text and duplicate
   keys behave as in the original without any code for them). Rules `json.01` to `json.06`, `java.01` to `java.05`,
   `data.01`, `data.03` to `data.09`, `routing.02` to `routing.05`, `auth.03` to `auth.05`, `headers.03`,
   `build.01`, `build.03`.
6. **A planted defect that changed nothing** (seeded-defect run 50377021045, 13 of 17 caught, one result unlike its
   prediction): `bad-token-401` first only recorded `ctx.error(..., InvalidCredentials)` for a bad token. No finding,
   because nothing answered: Ktor 3.6.3 answers 401 for an error only through a registered challenge
   (`executeChallenges` loops over the challenges, then over `allErrors`, which keeps `AuthenticationFailedCause.Error`
   only), so the call went on anonymously, as in the original. Ktor's jwt provider registers that challenge
   (`bearerChallenge` in `JWTAuth.kt`); the patch now does the same (`ctx.challenge(...) { ch, _ -> ch.complete() }`).
   The table was wrong, not the judge. Rule `auth.02` names both halves.

## Turned into rules

- `routing.01`, `auth.01`, `auth.02`, `headers.01`, `headers.02`: from entry 1
- `data.02`: from entry 2
- `auth.02`: also from entry 6 (a failure without a challenge is not an answer)
- `build.02`: from entry 4
- `routing.02` to `routing.05`, `auth.03` to `auth.05`, `headers.03`, `json.01` to `json.06`, `java.01` to `java.05`,
  `data.01`, `data.03` to `data.09`, `build.01`, `build.03`: from entry 5 (each held on the first judged run; the
  requests and planted defects that show each one are named in its row)

## Not turned into rules

- Entry 3: a flag of the rig, not of a Ktor port.
