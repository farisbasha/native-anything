---
when: phase=port|fix, mode=api, area=handlers|serialization|validation
level: must
check: G16
evidence: examples/api-spring-to-ktor/port/src/main/kotlin/realworld/Spring.kt
---
# Jackson, MVC's message converters and Bean Validation in Ktor

Spring reads and writes JSON with Jackson, which Ktor can call directly. Use Jackson itself, configured like Spring
Boot, and skip Ktor's ContentNegotiation, whose media-type and error answers are its own. Evidence: the port and the
`edge/` requests and planted defects named in each row.

| id | Spring | Ktor | Why |
|---|---|---|---|
| json.01 | Jackson's converter writes `application/json` with no charset | `respondBytes(mapper.writeValueAsBytes(body), ContentType.Application.Json, status)` | The judge compares content-type parameters; Ktor's Jackson converter writes `charset=UTF-8` (defect `json-charset`). |
| json.02 | `@RequestBody` with `spring.jackson.deserialization.UNWRAP_ROOT_VALUE=true` and `@JsonRootName` | `ObjectMapper` with `FAIL_ON_UNKNOWN_PROPERTIES` off, `readerFor(Param::class.java).with(UNWRAP_ROOT_VALUE)` on the raw bytes, `@JsonRootName` on the param class | The same library gives the same answers: a number for a String field keeps its text (`1E2`, `edge/18`), text after the value is ignored (`edge/22`), the last duplicate key wins (`edge/23`). |
| json.03 | a body Jackson refuses is a 400 with no body; no `Content-Type` is a 400 with an empty body, else 415; a form POST with unprintable names is a 500 (StrictHttpFirewall) | check the media type and the form case before Jackson; any `JsonProcessingException` is a 400 with no body | `call.receive<T>()` through ContentNegotiation answers 415 and 400 by its own rules (probes `body-*`). |
| json.04 | Lombok `@Builder.Default` fields of `UpdateUserParam` and `UpdateArticleParam` start at `""`; `User.update` and `Article.update` skip a value that is null or empty (`Util.isEmpty`) | give those params properties that start at `""` and treat null and `""` alike as "leave unchanged" | A port that writes null clears `bio` or `image`, which the original keeps (planted defect `null-bio-written` of the Axum proof). |
| json.05 | Jackson writes every getter: `ArticleData.getId()` and `getCursor()` (`{"data": updatedAt}`) | write `id` and `cursor` with every article and comment, in a `linkedMapOf` in getter order | Missing keys are findings on every article answer. |
| json.06 | Bean Validation messages per field, `{"errors":{"field":[...]}}` with 422 | collect them in the validators' order in one map per request | The judge compares the lists in order. |

Calibrated: Jackson 2.23 (port) against Jackson 2.13 (Spring Boot 2.6.3).
