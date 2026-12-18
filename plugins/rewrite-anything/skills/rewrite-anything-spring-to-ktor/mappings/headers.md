---
when: phase=port|fix, mode=api, area=global|headers
level: must
check: G16
evidence: examples/api-spring-to-ktor/port/src/main/kotlin/realworld/Spring.kt
---
# Spring Security's headers and CORS with Ktor plugins

The judge compares every header a client acts on (#502). What Spring Security writes on every answer of its filter
chain is listed in `packs/spring-to-axum/mappings/headers.md`; this is how Ktor writes it. Evidence: Ktor 3.6.3
sources (`DefaultHeaders.kt`, `cors/CORS.kt`), the port and the planted defects named in each row.

| id | Spring Boot 2 / Spring Security 5 | Ktor | Why |
|---|---|---|---|
| headers.01 | `HeaderWriterFilter`: `Cache-Control: no-cache, no-store, max-age=0, must-revalidate`, `Pragma: no-cache`, `Expires: 0`, `X-Content-Type-Options: nosniff`, `X-XSS-Protection: 1; mode=block`, `X-Frame-Options: DENY`, each only when the answer has none | `install(DefaultHeaders) { header(...) }` inside `routing {}` (`routing.01`) | DefaultHeaders adds a header only when it is missing (`if (!call.response.headers.contains(name))`), Spring's rule; it also adds `Date` and `Server`, which the judge does not compare. |
| headers.02 | `CorsFilter` with the original's `CorsConfiguration` (DefaultCorsProcessor): three `Vary` values on every answer; a preflight answers the requested headers that are allowed; a refusal is 403 `Invalid CORS request` with no content type | a route-scoped plugin of your own (`createRouteScopedPlugin`, `onCall`) that follows DefaultCorsProcessor, installed next to DefaultHeaders | Ktor's CORS plugin adds `Vary: Origin` only without a wildcard host, refuses with an empty 403, refuses a preflight unless every requested header is allowed and answers its whole sorted list (`CORS.kt`); `cors/03` and every `vary` differ (defect `ktor-cors-plugin`). |
| headers.03 | Tomcat's 400 page says `Content-Language: en`; the firewall's 401 has no header at all | set `Content-Language` on the Tomcat answer; answer both in the Setup phase, before the route-scoped plugins | `content-language` differed on 18 answers in the Go and Axum ports of the same original. |

Calibrated: Ktor 3.6.3, Spring Security 5.6, Tomcat 9.
