---
when: phase=port|fix, mode=api, area=global|routing|auth
level: should
check: review
evidence: examples/api-spring-to-go/port/src/main.go
---
# Spring Boot to Go: routing, the security gate and CORS

How Spring MVC routing, Spring Security's filter chain and its CORS filter map to the Go standard library
(`net/http`, Go 1.22 method patterns). Every row was exercised by the RealWorld port in `examples/api-spring-to-go/port`.

| id | Spring | Go | Why |
|---|---|---|---|
| routing.01 | `@RestController` + `@RequestMapping("/articles/{slug}")` | `mux.Handle("GET /articles/{slug}", h)`, read it with `r.PathValue("slug")` | Go 1.22 patterns name the method and the wildcard; `chi` or Gin add nothing this original needs. Keep the original's paths (no `/api` prefix here). |
| routing.02 | Spring Security runs before MVC (`anyRequest().authenticated()`) | one `http.Handler` that wraps the mux: CORS, token, gate, then routing | A 401 for an anonymous request must come before any 404 or 405. Middleware on single routes runs after routing and answers 404 first. |
| routing.03 | `antMatchers(GET, "/articles/**")` | match the raw path (`r.URL.EscapedPath()`), `p` or `p/...` | Ant `/**` matches the path itself and everything below. The exclusion `GET /articles/feed` comes first. |
| routing.04 | 405 with `Allow` from `ResponseEntityExceptionHandler` | `mux.Handler(r)` returns pattern `""`: build 405 and `Allow` from your own route table, in its order | ServeMux's own 405 writes `text/plain` and its own `Allow` order; Spring writes an empty body. |
| routing.05 | `OPTIONS` on a mapped path: 200, `Allow` with `HEAD` and `OPTIONS` added | answer before the mux from the same route table | ServeMux has no OPTIONS handling; without this the port answers 405. |
| routing.06 | trailing slash matches (`/tags/` is `/tags`) | strip one trailing slash before routing; never let ServeMux clean or redirect a path | ServeMux answers `301` for `//` and `..` and `/tags/` is a different pattern. |
| routing.07 | literal before pattern (`/articles/feed` over `/articles/{slug}`) | nothing to do: ServeMux picks the more specific pattern | Unlike Express, registration order does not matter. |
| routing.08 | Spring Boot's error page for unknown routes and `@ResponseStatus` exceptions | `sendFail` writes `{"timestamp","status","error","path"}`, path from `r.RequestURI` without the query | Use the request path as sent, not the stripped routing path. |
| routing.09 | `HttpStatusEntryPoint(401)` | `w.WriteHeader(401)` and nothing else | `http.Error` writes `text/plain` and a body; Spring writes neither. |
| routing.10 | a panic or an exception in a controller | `recover()` in the outer handler, then the 500 error page; log with `slog` | net/http's own recovery closes the connection with no answer. |

## CORS (Spring Security `.cors()` with a `CorsConfigurationSource`)

| id | Spring | Go | Why |
|---|---|---|---|
| cors.01 | `CorsFilter` (DefaultCorsProcessor) before the token filter | `applyCORS(w, r)` first in `ServeHTTP`; it answers preflights itself | A preflight never reaches the 401 gate in the original. |
| cors.02 | `Vary: Origin`, `Access-Control-Request-Method`, `Access-Control-Request-Headers` on every response | three `Header().Add("Vary", ...)` lines before anything else | Every response passes the filter, cross-origin or not. |
| cors.03 | allowed origins `*`, credentials off | `Access-Control-Allow-Origin: *` on cross-origin requests | Same-origin (scheme, host and port of `Origin` equal the request) is not a CORS request. |
| cors.04 | preflight: method in the list, requested headers filtered case-insensitively | `Allow-Methods` = the configured list joined with `,`; `Allow-Headers` = the requested names that match, joined with `, ` | A preflight with only unknown headers, an unknown method or no origin text is rejected. |
| cors.05 | `rejectRequest`: 403 and `Invalid CORS request` | set `Header()["Content-Type"] = nil`, then write the text | Go sniffs and adds `text/plain; charset=utf-8` unless the key is set to nil. |
| cors.06 | an `OPTIONS` with `Origin` but no `Access-Control-Request-Method` | a CORS request with method `OPTIONS`, which the list does not allow: 403 | It is not a preflight in Spring 5.3. |

Evidence: the port in [examples/api-spring-to-go/port](../../../examples/api-spring-to-go/port), the `cors/` requests
of [spring-vs-go.api.json](../../../examples/api-spring-to-go/spring-vs-go.api.json) and the
[proof report](../../../examples/api-spring-to-go/results/proof-report.v0.json). Versions: Spring Boot 2.6.3, Spring
Security 5.6, Go 1.26 (**calibrated**: the rows describe these versions).
