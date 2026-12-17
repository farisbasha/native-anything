---
when: phase=scaffold|port|fix, mode=api, area=global|routing|auth|errors
level: must
check: G16
evidence: examples/api-spring-to-axum/port/src/spring.rs
---
# Spring MVC and Spring Security to Axum layers

Spring answers many requests before a controller runs. Rebuild its filters as tower layers around the router, in
Spring's order, on the raw path. Evidence: the port, entry 3 of `proof/PORT-LOG.md`, the Spring-to-NestJS proof.

| id | Spring | Axum | Why |
|---|---|---|---|
| routing.01 | filter chain, then DispatcherServlet | `ServiceBuilder`: error page, then security, then OPTIONS, then the `Router` as the inner service; never `Router::layer` for these | Inside the router, Axum's method-not-allowed path adds `Allow` to the security filter's 401 (six wrong-method probes). |
| routing.02 | Spring Security matches the exact path; MVC 5 matches with a trailing slash removed | rewrite the trailing slash only in front of the router, after security | `GET /tags/` without a token is 401 with no body in the original, 200 in a port that strips first (`flow/55`). |
| routing.03 | `WebSecurityConfig`: `permitAll` for POST `/users`, `/users/login`, GET `/articles/**`, `/profiles/**`, `/tags`, and `/graphql/**`; GET `/articles/feed` needs a user | a security layer: anonymous and not permitted is 401 with an empty body, before routing; unknown routes and wrong methods included | A 404 or 405 for an anonymous request is a door the original does not show (probes `unknown-route`, `method-unsupported`). |
| routing.04 | `JwtTokenFilter`: `header.split(" ")[1]`, any scheme; a bad or expired token is anonymous | read the second word, drop trailing empty parts as Java's `split` does; never answer a bad token yourself | `Bearer` works like `Token` (probe `auth-wrong-scheme`); `abc.def.ghi` is the same as no header. |
| routing.05 | Spring Boot's `/error` JSON for `sendError` and uncaught exceptions | a marker on the response, rendered by the outermost layer with the raw path: `timestamp`, `status`, `error`, `path` | Only the outermost layer still knows the path the client sent. |
| routing.06 | 400 and 415 from MVC have no body; 415 sends `Accept: application/json, application/*+json` | `Fail::Empty(status, headers)` | A JSON error body where Spring sends none is a finding on every `body-*` probe. |
| routing.07 | OPTIONS on a known path is 200 with `Allow` (GET adds HEAD, OPTIONS always) | a layer before the router | Axum answers 405. |
| routing.08 | Tomcat refuses `%2F` and `%5C` in the path; Spring Security's StrictHttpFirewall refuses `;`, `\\`, `%25`, `%2E`, `%00`, `//`, `.` and `..` segments | one `front` layer outside everything: Tomcat's 400 HTML page, then the firewall's 401 with no body and no `Vary` | Both answer before any filter, so neither carries `Vary` nor CORS headers (Go lane `edge/` requests, PORT-LOG entry 5). |
| routing.09 | `corsConfigurationSource`: CorsFilter first in the chain | after the firewall: three `Vary` values on every response, `Access-Control-Allow-Origin: *` for a cross-origin request, a preflight answered 200 with the allowed methods and headers, a refused one 403 `Invalid CORS request` with no content type | 519 `vary` findings in the first run with the header list compared. |

Calibrated: Spring Boot 2.6.3, axum 0.8.9.
