---
when: phase=port|fix, mode=api, area=global|routing|auth
level: should
check: review
evidence: examples/api-spring-to-go/port/src/main.go
---
# Spring Boot to Go: routing, the security gate and CORS

How Spring MVC routing, Spring Security's filter chain and its CORS filter map to the Go standard library
(`net/http`, Go 1.22 method patterns). "Seen in" names the request of the proof, the unit test or the seeded defect that shows each row.

| id | Spring | Go | Why | Seen in |
|---|---|---|---|---|
| routing.01 | `@RestController` + `@RequestMapping("/articles/{slug}")` | `mux.Handle("GET /articles/{slug}", h)`, read it with `r.PathValue("slug")` | Go 1.22 patterns name the method and the wildcard; `chi` or Gin add nothing this original needs. Keep the original's paths (no `/api` prefix here). | every collection request with a slug, e.g. `articles/09-get-single-article` |
| routing.02 | Spring Security runs before MVC (`anyRequest().authenticated()`) | one `http.Handler` that wraps the mux: CORS, token, gate, then routing | A 401 for an anonymous request must come before any 404 or 405. Middleware on single routes runs after routing and answers 404 first. | `flow/32-unknown-route-authed`, probes `auth-missing`, `auth-garbage`; defect `gate-after-routing` |
| routing.03 | `antMatchers(GET, "/articles/**")` | match the raw path (`r.URL.EscapedPath()`), `p` or `p/...` | Ant `/**` matches the path itself and everything below. The exclusion `GET /articles/feed` comes first. | `errors-articles/05-get-feed-no-auth` |
| routing.04 | 405 with `Allow` from `ResponseEntityExceptionHandler` | `mux.Handler(r)` returns pattern `""`: build 405 and `Allow` from your own route table, in its order | ServeMux's own 405 writes `text/plain` and its own `Allow` order; Spring writes an empty body. | `flow/33-method-not-allowed-authed` |
| routing.05 | `OPTIONS` on a mapped path: 200, `Allow` with `HEAD` and `OPTIONS` added | answer before the mux from the same route table | ServeMux has no OPTIONS handling; without this the port answers 405. | `flow/53-options-users-anon` |
| routing.06 | trailing slash matches (`/tags/` is `/tags`) | strip one trailing slash before routing; never let ServeMux clean or redirect a path | ServeMux answers `301` for `//` and `..` and `/tags/` is a different pattern. | `flow/55-tags-trailing-slash-anon`, `flow/56-tags-trailing-slash-authed` |
| routing.07 | literal before pattern (`/articles/feed` over `/articles/{slug}`) | nothing to do: ServeMux picks the more specific pattern | Unlike Express, registration order does not matter. | `flow/18-feed`, `feed/*` |
| routing.08 | Spring Boot's error page for unknown routes and `@ResponseStatus` exceptions | `sendFail` writes `{"timestamp","status","error","path"}`, path from `r.RequestURI` without the query | Use the request path as sent, not the stripped routing path. | `errors-articles/02-get-unknown-slug`, `flow/21`, `flow/28` |
| routing.09 | `HttpStatusEntryPoint(401)` | `w.WriteHeader(401)` and nothing else | `http.Error` writes `text/plain` and a body; Spring writes neither. | `errors-articles/05-get-feed-no-auth`; defect `unauthorized-403` |
| routing.10 | a panic or an exception in a controller | `recover()` in the outer handler, then the 500 error page; log with `slog` | net/http's own recovery closes the connection with no answer. | defect `gate-after-routing` (a nil principal panics: 500 with the error page) |
| routing.11 | Spring Security's `StrictHttpFirewall` (5.6 defaults) rejects `//`, `;`, `%25` and `%2E` in the raw path | `firewallRejects` before the CORS filter: 401, no body, no `Vary` | The rejection ends on the error dispatch, which the gate answers with 401. The port also blocks `%3B`, `%00` and `.` segments, which no request reaches. | `edge/15`, `edge/16`, `edge/26`, `edge/28`, `edge/30`, `edge/31` |
| routing.12 | Tomcat refuses `%2F` and `%5C` in the path before Spring runs | `containerRejects`: 400, `text/html;charset=utf-8`, Tomcat's error page copied byte for byte | Not Spring at all: the servlet container answers. | `edge/27-encoded-slash`, `edge/29-encoded-backslash` |

## CORS (Spring Security `.cors()` with a `CorsConfigurationSource`)

| id | Spring | Go | Why | Seen in |
|---|---|---|---|---|
| cors.01 | `CorsFilter` (DefaultCorsProcessor) before the token filter | `applyCORS(w, r)` first in `ServeHTTP`; it answers preflights itself | A preflight never reaches the 401 gate in the original. | `cors/02-preflight-feed-anonymous` (200, not 401) |
| cors.02 | `Vary: Origin`, `Access-Control-Request-Method`, `Access-Control-Request-Headers` on every response | three `Header().Add("Vary", ...)` lines before anything else | Every response passes the filter, cross-origin or not. | every response; defect `cors-vary-missing` |
| cors.03 | allowed origins `*`, credentials off | `Access-Control-Allow-Origin: *` on cross-origin requests | Same-origin (scheme, host and port of `Origin` equal the request) is not a CORS request. | `cors/07-get-tags-cross-origin`, `cors/10-login-cross-origin` |
| cors.04 | preflight: method in the list, requested headers filtered case-insensitively | `Allow-Methods` = the configured list joined with `,`; `Allow-Headers` = the requested names that match, joined with `, ` | A preflight with only unknown headers, an unknown method or no origin text is rejected. | `cors/01`, `cors/03-preflight-some-headers-allowed`, `cors/05`, `cors/11` |
| cors.05 | `rejectRequest`: 403 and `Invalid CORS request` | set `Header()["Content-Type"] = nil`, then write the text | Go sniffs and adds `text/plain; charset=utf-8` unless the key is set to nil. | `cors/04-preflight-header-refused` |
| cors.06 | an `OPTIONS` with `Origin` but no `Access-Control-Request-Method` | a CORS request with method `OPTIONS`, which the list does not allow: 403 | It is not a preflight in Spring 5.3. | `cors/09-options-without-request-method` |

Evidence: the port in [examples/api-spring-to-go/port](../../../examples/api-spring-to-go/port), the `cors/` requests
of [spring-vs-go.api.json](../../../examples/api-spring-to-go/spring-vs-go.api.json) and the
[proof report](../../../examples/api-spring-to-go/results/proof-report.v0.json). Versions: Spring Boot 2.6.3, Spring
Security 5.6, Go 1.26 (**calibrated**: the rows describe these versions).
