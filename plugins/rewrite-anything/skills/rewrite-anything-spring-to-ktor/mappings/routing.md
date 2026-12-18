---
when: phase=scaffold|port|fix, mode=api, area=global|routing|errors
level: must
check: G16
evidence: examples/api-spring-to-ktor/port/src/main/kotlin/realworld/Main.kt
---
# Spring's filter chain and MVC in Ktor's pipeline

Spring answers many requests before a controller runs, on the raw path. Put each Spring layer in the Ktor phase or
route that sees the same requests. Evidence: the port's `Main.kt`, the first judged run (PORT-LOG entry 5) and the
planted defects named in each row.

| id | Spring | Ktor | Why |
|---|---|---|---|
| routing.01 | Tomcat and StrictHttpFirewall answer before every filter; every other answer passes Spring Security's filters | the Tomcat and firewall checks in `intercept(ApplicationCallPipeline.Setup)` with `finish()`; DefaultHeaders and the CORS plugin installed inside `routing {}`, not on the application | An application-wide DefaultHeaders also writes its headers on the firewall's 401 and Tomcat's 400 (defect `default-headers-app-wide`); a route-scoped plugin sees routed calls only. |
| routing.02 | Spring Security matches the exact path; MVC 5 matches with one trailing slash removed | `install(IgnoreTrailingSlash)` for routing; the security rules read `call.request.uri` (raw), never the routed path | `GET /tags/` without a token is a 401 in the original, 200 in a port that strips the slash first (`flow/55`, defect `slash-stripped-before-gate`). |
| routing.03 | an unknown route or a wrong method without a user is a 401; with a user, Spring Boot's 404 or a 405 with `Allow`; OPTIONS on a known path is 200 with `Allow` | a catch-all `route("{...}") { handle { } }` inside the same `authenticate` block as the controllers, answering 404, 405 and OPTIONS from a table of the original's mappings | Every request then becomes a routed call, so the authentication and the security rules run for it; outside the block an anonymous unknown route is a 404 (defect `gate-on-known-routes-only`). |
| routing.04 | Spring MVC answers HEAD for every GET mapping; Spring Security's rules see the method `HEAD` | `install(AutoHeadResponse)`; for Spring's rules read the method from `call.request.local.method` | AutoHeadResponse 3.6.3 sets the routing method to GET (`call.mutableOriginConnectionPoint.method = HttpMethod.Get`); `call.request.httpMethod` then says GET. |
| routing.05 | Spring Boot's error JSON (`timestamp`, `status`, `error`, `path`, no `message`) for 403, 404 and 500; 400 and 415 with no body; `Allow` on 405 | one exception type for every stop (status, headers, body or error page), caught where the handler runs; any other exception is the 500 page | A `message` key, or a body where MVC sends none, is a finding on every probe (defect `error-page-with-message`). |

Calibrated: Ktor 3.6.3 (Netty), Spring Boot 2.6.3.
