# Port log: spring-to-axum

Written while porting. Each entry: what happened, the evidence, what was done. Runs marked "local" ran the pinned
original as a jar built with Gradle 7.4 on JDK 17 (the rig builds it on Java 11) against the port's debug build, each
with its own SQLite file, on a Mac; hosted runs are named by their run id.

## What I read

- The original at its pin: `WebSecurityConfig`, `JwtTokenFilter`, the `api/*Api.java` controllers, the command and
  query services, the MyBatis mappers (`src/main/resources/mapper/*.xml`), `V1__create_tables.sql`.
- `examples/api-spring-to-nestjs/port/src` (the NestJS port proven 516 of 516 against the same original) and
  `packs/spring-to-nestjs/mappings/behaviour-to-keep.md`.
- `packs/express-to-axum` (rules `build.*`, `routing.05`) and its port log.

## Log

1. **A guessed test value was wrong, the code was right.** The first unit test asserted a `String.hashCode` value
   written from memory; it failed. A JDK 17 printed `"dragons".hashCode()` = 1912538304 and three `HashSet` orders,
   which the port already produced. The test now holds the JDK's output, and says so. Rule `java.01`.
2. **The local rig hung, not the port.** `cd $D && java ... &` backgrounds a subshell that keeps the caller's
   stdout pipe open, so `rwa`'s reset never returned; a readiness `curl` without `-m` also waited forever on a
   connection Spring accepted while starting. Found by `sample` (bash in `wait4`, fds 1 and 2 on the pipe). Fixed in
   the local script; the committed rig uses Docker and was not affected. Not a rule: local tooling.
3. **First clean local run: 497 of 516, three causes.**
   - `GET /tags/` without a token: the original answers 401 with no body, the port 200. Spring Security permits
     `/tags`, not `/tags/`; MVC then matches `/tags/` to `/tags`. The port stripped the slash before its security
     layer. Rule `routing.02`.
   - `DELETE /articles` and five more wrong-method probes without a token: same status (401), but the port added
     `Allow`. The security layer ran inside the router, so Axum's method-not-allowed path added the header to the
     401. Rule `routing.01`.
   - The feed of a user who follows someone without articles in the page: the original answers 500 (MyBatis renders
     an empty `in ()` list as nothing, a syntax error, in `fillExtraInfo`); the port had guarded the empty case.
     Rule `data.04`.
   Next local run: 516 of 516, noise 0 of 495.
4. **`rsa` kept out of the lock file from the start.** Lesson of express-to-axum (Dependabot alert #78): the port
   depends on `sqlx-core` and `sqlx-sqlite`, not the `sqlx` facade; `cargo tree -i rsa --target all` matches nothing
   and the local proof stayed 516 of 516. Rule `build.01`.

5. **More requests, stricter headers (PREREG amendment).** With the Go lane's 43 `edge/` and `cors/` requests and its
   header list (`vary`, CORS headers), the first local run was 43 of 630: 519 `vary` findings (Spring's CorsFilter adds
   three `Vary` values to every response), plus the firewall, Tomcat's 400 page, preflights and refused CORS requests.
   One `front` layer outside everything (Tomcat page, then StrictHttpFirewall's 401 with no `Vary`, then CORS), the
   first of repeated int parameters, Jackson ignoring text after the first value, and a strictly increasing
   millisecond clock: 626 of 630. Rules `routing.08`, `routing.09`, `java.06`, `java.09`, `data.09`. The Go port
   (`examples/api-spring-to-go/port/src/cors.go`, `firewall.go`) was the map; each rule was checked against the
   original's answers in this run.
6. **Two Java details my rules had wrong or open.** Jackson gives a String field the number's source text (`1.50`,
   `1E2`); PREREG had listed this as not checked, and `java.04` said "turn the scalar into its text". serde_json's
   `arbitrary_precision` still rewrote `1E2` as `1e+2`; reading the field as `RawValue` keeps the exact text. And
   `@NotBlank` trims only characters up to U+0020 (Java's `String.trim`), so a no-break space is not blank; Rust's
   `trim` removed it. 630 of 630. Rules `java.04`, `java.05`.

## Turned into rules

- `routing.01`: from entry 3 (layer order)
- `routing.02`: from entry 3 (trailing slash and security)
- `data.04`: from entry 3 (empty `in ()`)
- `java.01`: from entry 1
- `build.01`: from entry 4
- `routing.08`, `routing.09`, `java.06`, `java.09`, `data.09`: from entry 5
- `java.04`, `java.05`: from entry 6

## Not turned into rules

- Entry 2: a fault of the local investigation script, not of the port or the rig.
