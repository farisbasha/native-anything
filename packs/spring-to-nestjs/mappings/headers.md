---
when: phase=port|fix, mode=api, area=global|headers
level: must
check: G16
evidence: examples/api-spring-to-nestjs/port/src/spring-filters.ts
---
# Response headers: Spring Security's header writers in the port

With Spring Security and `http.headers()` at its defaults, `HeaderWriterFilter` (before `CorsFilter`) writes on every answer of the filter chain, error pages and CORS refusals included: `Cache-Control: no-cache, no-store, max-age=0, must-revalidate`, `Pragma: no-cache`, `Expires: 0` (only when none is set), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection` (`1; mode=block` in 5.x), HSTS on HTTPS only. `CorsFilter` adds `Vary: Origin, Access-Control-Request-Method, Access-Control-Request-Headers` to every answer it sees. `StrictHttpFirewall` refusals and Tomcat's own 400 page come before the chain and carry none (source: spring-security-web 5.6 `HeaderWriterFilter`, `CacheControlHeadersWriter`, `DefaultCorsProcessor`). This is how the port applies it.

| id | Spring Boot 2 / Spring Security 5 | Port | Why |
|---|---|---|---|
| headers.01 | `HeaderWriterFilter` defaults on every answer of the filter chain: `Cache-Control: no-cache, no-store, max-age=0, must-revalidate`, `Pragma: no-cache`, `Expires: 0`, `X-Content-Type-Options: nosniff`, `X-XSS-Protection: 1; mode=block`, `X-Frame-Options: DENY` | `springSecurityHeaders`, the first Express middleware of the Nest app | The hosted re-judge of #502 (run 50185308964) showed the five compared ones missing on every answer that passed the firewall. |
| headers.02 | `CorsFilter` with the original's `corsConfigurationSource`: `Vary: Origin, Access-Control-Request-Method, Access-Control-Request-Headers` on every answer; a cross-origin request gets `Access-Control-Allow-Origin: *`; a preflight is answered (200) or refused (403) by the filter | `springCors`, right after `springSecurityHeaders`, a translation of the Go port's `applyCORS` (Nest's `enableCors` adds `Vary` only for a dynamic origin) | `vary` was missing on all 477 answers of the re-judge; the corpus sends no `Origin`, so the cross-origin cases are ported, not proven. |

Calibrated: Spring Boot 2.6, Spring Security 5.6, Tomcat 9 (the original's build.gradle).
