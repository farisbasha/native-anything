---
when: phase=scaffold|port|fix, mode=api, area=auth
level: must
check: G16
evidence: examples/api-spring-to-ktor/port/src/main/kotlin/realworld/Auth.kt
---
# Spring Security's token filter and rules with Ktor's Authentication plugin

The original authenticates in a servlet filter (`JwtTokenFilter`) and decides access by URL
(`authorizeRequests()`). A bad token is an anonymous request, never an error. Evidence: the port's `Auth.kt` and
`Spring.kt`, Ktor 3.6.3 `AuthenticationPlan.kt` and the planted defects named in each row.

| id | Spring | Ktor | Why |
|---|---|---|---|
| auth.01 | `JwtTokenFilter`: `header.split(" ")[1]`, any scheme, trailing empty parts dropped | a provider of your own, `provider("spring") { authenticate { ctx -> ... ctx.principal(user) } }`, reading the second word of `Authorization` | Ktor's header parser and its jwt provider read `Bearer` only; the corpus sends `Token <jwt>` (defect `bearer-scheme-only`). |
| auth.02 | a missing, bad or expired token, or a token of a deleted user, leaves the request anonymous | in the provider, return without `ctx.error(...)` for each of them; wrap the routes in `authenticate("spring", strategy = AuthenticationStrategy.Optional)` | Ktor's jwt provider registers a challenge for a bad token, which answers 401 on public routes too (defect `bad-token-401`). A failure recorded with `ctx.error` and no challenge answers nothing (PORT-LOG entry 6): do not rely on it either way, record none. |
| auth.03 | `authorizeRequests()`: `permitAll` for POST `/users`, `/users/login`, GET `/articles/**`, `/profiles/**`, `/tags`, any OPTIONS; GET `/articles/feed` needs a user; anything else anonymous is a 401 with no body | a route-scoped plugin with `on(AuthenticationChecked)` installed inside the `authenticate` block, deciding on the raw path and the sent method | It runs after the provider and before the handler, for every routed call (`routing.03`); `call.principal<User>()` is the `@AuthenticationPrincipal`. |
| auth.04 | jjwt HS512 with the `jwt.secret` bytes, subject = user id, expiry 24 h | Auth0 java-jwt (`Algorithm.HMAC512`), the library under `ktor-server-auth-jwt` | The token text is not the original's byte for byte; the judge masks tokens, and each side only reads the tokens it issued. |
| auth.05 | `BCryptPasswordEncoder` (cost 10, the first 72 bytes count, an encoded value that is not bcrypt never matches) | jBCrypt `hashpw`/`checkpw` behind the original's `BCRYPT_PATTERN` check | Requests `edge/01` to `edge/05` log in with passwords around 72 bytes; they answer alike. |

Calibrated: Ktor 3.6.3, java-jwt 4.6.2, jBCrypt 0.4, Spring Security 5.6.
