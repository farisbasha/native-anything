---
when: phase=port|fix, mode=api, area=global|headers
level: must
check: G16
evidence: examples/api-spring-to-axum/port/src/spring.rs
---
# Response headers: Spring Security's header writers in the port

With Spring Security and `http.headers()` at its defaults, `HeaderWriterFilter` (before `CorsFilter`) writes on every answer of the filter chain, error pages and CORS refusals included: `Cache-Control: no-cache, no-store, max-age=0, must-revalidate`, `Pragma: no-cache`, `Expires: 0` (only when none is set), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection` (`1; mode=block` in 5.x), HSTS on HTTPS only. `CorsFilter` adds `Vary: Origin, Access-Control-Request-Method, Access-Control-Request-Headers` to every answer it sees. `StrictHttpFirewall` refusals and Tomcat's own 400 page come before the chain and carry none (source: spring-security-web 5.6 `HeaderWriterFilter`, `CacheControlHeadersWriter`, `DefaultCorsProcessor`). This is how the port applies it.

| id | Spring Boot 2 / Spring Security 5 | Port | Why |
|---|---|---|---|
| headers.01 | `HeaderWriterFilter` defaults on every answer of the filter chain: `Cache-Control: no-cache, no-store, max-age=0, must-revalidate`, `Pragma: no-cache`, `Expires: 0`, `X-Content-Type-Options: nosniff`, `X-XSS-Protection: 1; mode=block`, `X-Frame-Options: DENY` | `security_headers` in `spring::front`, after the Tomcat 400 and firewall 401 answers and around the CORS filter and the rest of the chain; `HeaderMap::entry(..).or_insert`, the cache trio only when none is set | The hosted re-judge of #502 (run 50185308964) showed the five compared ones missing on every answer that passed the firewall. |
| headers.02 | Tomcat's own 400 page for `%2F`/`%5C` in the path comes before Spring and says `Content-Language: en` (ErrorReportValve sets the locale from the request: Accept-Language, else the server default, en; the corpus sends none); firewall refusals carry no header at all | the Tomcat answer sets `Content-Language: en`; neither answer gets the security headers | `content-language` differed on 18 answers (spring-to-axum and spring-to-go corpora). |

Calibrated: Spring Boot 2.6, Spring Security 5.6, Tomcat 9 (the original's build.gradle).
