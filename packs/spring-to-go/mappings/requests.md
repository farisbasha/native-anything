---
when: phase=port|fix, mode=api, area=requests|validation|errors|auth
level: should
check: review
evidence: examples/api-spring-to-go/port/src/http.go
---
# Spring Boot to Go: requests, validation, errors and tokens

How `@RequestBody`, Bean Validation, the exception handlers and the JWT filter map to plain Go. Every row was
exercised by the RealWorld port in `examples/api-spring-to-go/port`.

| id | Spring | Go | Why | Seen in |
|---|---|---|---|---|
| requests.01 | `@RequestBody` with `UNWRAP_ROOT_VALUE` and `@JsonRootName("user")` | read the raw body, decode with `json.Decoder.UseNumber()`, require one key named `user` holding an object | Anything else is a 400 with an empty body. `json.Unmarshal` into a struct accepts extra roots and wrong types silently. | probes `body-null`, `body-empty-object`; `edge/24-extra-root`, `edge/22-trailing-json`, `edge/23-duplicate-key` |
| requests.02 | Jackson coerces scalars to `String` | `json.Number` keeps its text (`1.50` stays `1.50`), `true` is `"true"`, objects and arrays are a 400 | `"password": 12345` is accepted by the original. | `flow/52-register-charset-and-numeric-password`, `edge/17-decimal-username`, `edge/18-exponent-username` |
| requests.03 | no `Content-Type` with a body: 415; with no body: 400; a non-JSON type: 415 with `Accept: application/json, application/*+json` | check the header in that order before reading JSON; `r.Header["Content-Type"]` tells absent from empty | The order decides which error a broken request gets. | `flow/51-register-text-plain`, probes `body-no-content-type` |
| requests.04 | a form POST read as `@RequestBody` with a control character in a name | 500 (Spring Security's `StrictHttpFirewall`) | JSON sent as a form has a newline in its first "name". Go's `url.ParseQuery` drops bad pairs; decode like the WHATWG parser. | probes `body-wrong-content-type` (500 on register, login, create article) |
| requests.05 | `@NotBlank(message = "can't be empty")` | `blank(v)`: nil, or empty after trimming every rune up to U+0020 | Java's `String.trim`; `strings.TrimSpace` also trims Unicode spaces. | `errors-auth/*`, `edge/19-username-no-break-space`; defect `validation-message` |
| requests.06 | `@Email` (Hibernate Validator) | `isEmail`: null and empty valid, lengths in UTF-16 units, Go regexp ranges up to `\x{10FFFF}` | RE2 works on runes; Java's ranges see surrogate pairs. | `edge/20-email-non-ascii`, `edge/21-email-two-dots`, `TestIsEmail` |
| requests.07 | constraint validators (`DuplicatedEmailConstraint`) run during binding | the lookups in the same place, before the 404 lookup | A 422 comes before a 404 in the original. | `errors-auth/06`, `errors-auth/07` |
| requests.08 | `{"errors":{"field":["msg", ...]}}`, status 422 | `FieldErrors` with ordered keys | Several messages per field, in validation order. | `flow/08c-create-article-empty-fields`; defect `error-envelope` |
| requests.09 | `@RequestParam(defaultValue = "20") int limit` | `parseSpringInt` on the first value: whitespace dropped, hex and `#` accepted, int32 range, empty is the default | `strconv.Atoi` refuses `0x10`; `limit=1&limit=2` is 1 (not a 400 as `spring-to-nestjs/requests.07` says). | `edge/09` to `edge/14`, probes `pagination-limit-abc`, `TestParseSpringInt` |
| requests.10 | `new Page(offset, limit)` | `pageOf`: offset below 1 is 0, limit below 1 is 20, above 100 is 100 | Bad values are repaired, not rejected. | `flow/46-list-limit-1000`, probes `pagination`; defect `pagination-limit-cap` is an expected miss (fewer than 100 rows) |
| auth.01 | `JwtTokenFilter`: `header.split(" ")[1]` | `strings.Split(h, " ")`, drop trailing empty strings, take index 1 | The scheme is never checked (`Bearer` works); `Token  x` (two spaces) does not. | `flow/31-bearer-scheme-works`, probes `auth-wrong-scheme` |
| auth.02 | jjwt HS512, `sub` = user id, `exp` in 24 h | `github.com/golang-jwt/jwt/v5`, `jwt.WithValidMethods([]string{"HS512"})` | Pin the algorithm; the comparator masks tokens, so only validity matters. | every authenticated request (tokens are masked) |
| auth.03 | `@AuthenticationPrincipal User` | the user in the request context; `nil` on public routes | A bad token on a public route is anonymous, not a 401. | `comments/05-list-comments-without-auth`, probes `auth-garbage` on GET routes |
| auth.04 | `BCryptPasswordEncoder` (cost 10) | `golang.org/x/crypto/bcrypt`, cost 10, input cut to 72 bytes | The original ignores bytes after the 72nd; x/crypto returns an error for longer input instead. | `edge/01` to `edge/05` (80-byte password, a different tail after byte 72 logs in); defect `password-stored-plain` |

Evidence: [http.go](../../../examples/api-spring-to-go/port/src/http.go), [java.go](../../../examples/api-spring-to-go/port/src/java.go),
[security.go](../../../examples/api-spring-to-go/port/src/security.go), [java_test.go](../../../examples/api-spring-to-go/port/src/java_test.go),
the [proof report](../../../examples/api-spring-to-go/results/proof-report.v0.json). Versions: Spring Boot 2.6.3,
Hibernate Validator 6.2, jjwt 0.11.2, Go 1.26 (**calibrated**).
