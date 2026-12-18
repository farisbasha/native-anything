---
when: phase=plan|port|fix, mode=api, area=routing|auth|errors|data
level: must
check: review
evidence: https://github.com/gothinkster/spring-boot-realworld-example-app/tree/ee17e31aafe733d98c4853c8b9a74d7f2f6c924a
---
# What the original does that a port must keep

Read in the original at its pin (`WebSecurityConfig`, `JwtTokenFilter`, `CustomizeExceptionHandler`, the mapper XML)
and proven on it by the three ports of the same original (`examples/api-spring-to-nestjs`, `api-spring-to-go`,
`api-spring-to-axum`). Each row is behaviour, not a Ktor mapping; the Ktor rules come from this pack's port log.

| id | The original | Why it matters |
|---|---|---|
| keep.01 | Tomcat refuses `%2F` and `%5C` in the path with its own HTML 400 page; StrictHttpFirewall refuses `;`, `%25`, `%2E`, `%00`, `//` and `.` segments with a 401 and no body | Both answer before every filter: no security headers, no `Vary` (`packs/spring-to-axum` `routing.08`). |
| keep.02 | Spring Security's default header writers on every other answer: `Cache-Control: no-cache, no-store, max-age=0, must-revalidate`, `Pragma: no-cache`, `Expires: 0`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1; mode=block` | Compared on every response since #502 (`packs/spring-to-axum/mappings/headers.md`). |
| keep.03 | `CorsFilter` adds `Vary: Origin, Access-Control-Request-Method, Access-Control-Request-Headers` to every answer it sees; a refusal is 403 `Invalid CORS request` with no content type | 519 `vary` findings in the axum port's first run with headers compared. |
| keep.04 | `JwtTokenFilter` reads `Authorization` as `split(" ")[1]` with any scheme; a bad token leaves the request anonymous | The corpus sends `Token <jwt>`; a 401 for a bad token on a public route is a difference. |
| keep.05 | `permitAll` matchers on the path before routing; anything else without a user is 401 with no body, unknown routes and wrong methods included | An anonymous 404 or 405 is a door the original does not show. |
| keep.06 | Spring Boot's error JSON (`timestamp`, `status`, `error`, `path`, no `message`) for 403, 404 and 500; 400 and 415 with no body; 415 with `Accept: application/json, application/*+json`; 405 with `Allow` | Probes `body-*`, `unknown-route`, `method-unsupported`. |
| keep.07 | Validation errors as `{"errors":{"field":["message"]}}` with status 422 | `ErrorResourceSerializer`. |
| keep.08 | `new HashSet<>(tagList)`: tags stored and answered in Java's hash order; `null` `tagList` is a 500 | The order is visible in every article. |
| keep.09 | MyBatis `<foreach>` over an empty list renders nothing: a SQL error, 500 (the feed of a user whose followed authors have no article in the page) | A data layer that renders an empty `in` list as false answers 200. |
| keep.10 | `PUT /user` stores the new password as sent, without hashing; `bio` and `image` cannot be cleared | Visible in the users table and at the next login. |
