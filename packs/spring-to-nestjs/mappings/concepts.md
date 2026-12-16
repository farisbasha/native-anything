---
when: phase=port|fix, mode=api, area=global|routing|auth|requests|validation|errors|data
level: should
check: review
evidence: examples/api-spring-to-nestjs/port
---
# Spring Boot to NestJS: concepts

How the Spring Boot 2.6 constructs of a typical REST service map to NestJS 11 (Express 5 adapter), with the pitfall
the parity run showed. All rows were exercised by the RealWorld port in `examples/api-spring-to-nestjs/port`.

## Server, security and routing

| id | Spring | NestJS | Why |
|---|---|---|---|
| routing.01 | `@RestController` + `@RequestMapping("/articles/{slug}")` | `@Controller('articles/:slug')` | The original has no `/api` prefix. Keep the paths of the original, not of the specification. |
| routing.02 | `WebSecurityConfigurerAdapter` with `antMatchers(...).permitAll()` and `anyRequest().authenticated()` | an Express middleware in front of Nest (`securityGate`) that answers 401 with an empty body | Spring Security runs before MVC, so an anonymous request to an unknown route or with a wrong method is a 401, never a 404 or 405. A Nest guard runs after routing and would answer 404 first. |
| routing.03 | `JwtTokenFilter` (`header.split(" ")[1]`) | a middleware that takes the second space-separated element, whatever the scheme, and Java's `split` rules (trailing empty strings dropped) | `Bearer`, `Token` and any other word authenticate alike; `Token  x` (two spaces) does not. |
| routing.04 | `HttpStatusEntryPoint(401)` | `res.status(401).end()` | No body, no `WWW-Authenticate`. |
| routing.05 | `@AuthenticationPrincipal User user` | `req.principal`, set by the token middleware | `null` on public routes when the token is missing or invalid. |
| routing.06 | `@ResponseStatus(NOT_FOUND)` exceptions, unknown routes | `sendFail` writes Spring Boot's error page: `{"timestamp","status","error","path"}` with `application/json` | `sendError` hands the response to `BasicErrorController`; there is no `message` key. |
| routing.07 | 405 from `ResponseEntityExceptionHandler` | an exception filter that checks the route table and sets `Allow` | Only reachable for authenticated requests, because anonymous ones stop at the security gate. |
| routing.08 | case-sensitive paths, trailing slash allowed | `app.set('case sensitive routing', true)`, Express non-strict routing | Express matches case-insensitively by default. |
| routing.09 | literal route before pattern (`/articles/feed` before `/articles/{slug}`) | list `ArticlesController` before `ArticleController` in the module | Express matches in registration order; Spring picks the most specific pattern. |

## Request bodies, validation and errors

| id | Spring | NestJS | Why |
|---|---|---|---|
| requests.01 | `@RequestBody` with `UNWRAP_ROOT_VALUE=true` and `@JsonRootName("user")` | `readBean(req, 'user', fields)` over the raw body (`bodyParser: false`, `express.raw`) | The body must be one object named `user`; anything else is a 400 with an empty body. Nest's JSON parser and `ValidationPipe` cannot express that. |
| requests.02 | Jackson scalar coercion to `String` | numbers and booleans become strings; objects and arrays are a 400 | `"password": 12345` is accepted by the original. |
| requests.03 | `HttpMessageNotReadableException`, `HttpMediaTypeNotSupportedException` | 400 and 415 with empty bodies | The advice class extends `ResponseEntityExceptionHandler`, which returns no body. |
| requests.04 | a form POST read as `@RequestBody` | 500 when a form field has a control character, else 415 | `ServletServerHttpRequest` rebuilds the body from request parameters and Spring Security's `StrictHttpFirewall` rejects them. |
| requests.05 | `@Valid` + `@NotBlank(message = "can't be empty")`, `@Email` | `FieldErrors` collecting `{field: [messages]}`, answered as 422 | The error body is `{"errors":{"email":["can't be empty"]}}`; a field can carry several messages. |
| requests.06 | custom constraint validators (`DuplicatedEmailConstraint`) | explicit lookups in the same place of the flow | They run during argument validation, so the 422 comes before any 404. |
| requests.07 | `@RequestParam(defaultValue = "20") int limit` | `intParam`: empty means default, `a,b` and non-numbers are a 400, hex is accepted | Spring's conversion trims all whitespace and accepts `0x10`. |
| requests.08 | `new Page(offset, limit)` | `pageOf`: offset below 1 is 0, limit below 1 is 20, above 100 is 100 | Bad values are repaired, not rejected. |
| requests.09 | Jackson `DateTime` serialiser (`ISODateTimeFormat.dateTime().withZoneUTC()`) | `Date.prototype.toISOString` | Both give `2026-12-16T09:00:00.000Z`. |
| requests.10 | `application/json` response content type (no charset) | a `res.json` override | Express adds `; charset=utf-8`. |

## Data

| id | Spring | NestJS | Why |
|---|---|---|---|
| data.01 | Flyway `V1__create_tables.sql` on SQLite | the same DDL executed at start with `node:sqlite` | The logical mapping of the parity config is one SQL per table, identical on both sides. |
| data.02 | MyBatis mapper XML | the same SQL strings, bound with `?` | Joins, `limit` over joined rows and a missing `order by` are behaviour (see `behaviour-to-keep.md`). |
| data.03 | MyBatis nested result map (`<collection>`) | `groupArticles`: rows merge by article id, tags collect in row order | One article is several rows; the order of tags is the order of the join. |
| data.04 | `<foreach>` over an empty list | an `inList` helper that renders nothing, so the SQL is invalid | The original fails with a 500 there; the port fails the same way. |
| data.05 | `BCryptPasswordEncoder` | `bcryptjs` (`$2a$10$`) | Pure JavaScript, builds in any image. |
| data.06 | `jjwt` HS512 with `exp` 86400 s | `jsonwebtoken`, `algorithm: 'HS512'`, `expiresIn: 86400` | Tokens are masked by the comparator; only validity matters. |
| data.07 | `UUID.randomUUID()` ids, epoch-millisecond timestamps | `crypto.randomUUID()`, `Date.now()` | `sqlite-jdbc` stores `Timestamp` as integer milliseconds. |

Evidence: [the proof report](../../../examples/api-spring-to-nestjs/results/parity-report.v0.json), the port in
[examples/api-spring-to-nestjs/port](../../../examples/api-spring-to-nestjs/port). Versions: Spring Boot 2.6.3, Spring
Security 5.6, Hibernate Validator 6.2, MyBatis 2.2.2, NestJS 11, Node 22 (**calibrated**: the rows describe these versions).
