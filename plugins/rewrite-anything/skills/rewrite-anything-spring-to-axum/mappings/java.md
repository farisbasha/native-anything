---
when: phase=port|fix, mode=api, area=handlers|serialization|validation
level: must
check: G16
evidence: examples/api-spring-to-axum/port/src/java.rs
---
# Java and Jackson behaviour in Rust

Write each helper against a JDK, not from memory: run a five-line `java Oracle.java` and paste its output into the
unit test (PORT-LOG entry 1).

| id | Spring | Axum | Why |
|---|---|---|---|
| java.01 | `new HashSet<>(tagList)` | `String.hashCode` over UTF-16, capacity `max(n / .75 + 1, 16)` rounded up to a power of two, buckets in insertion order | The tags are stored and answered in that order: `["dragons","training"]` comes back as `training, dragons`. |
| java.02 | `Article.toSlug`: lower case, then runs of `& \| U+FE30..U+FFA0 ’ ” whitespace ? , .` become `-` | one regex with the same class | A trailing `?` becomes a trailing `-`. |
| java.03 | `@RequestBody` with `UNWRAP_ROOT_VALUE` | parse to `serde_json::Value`; exactly one root key with the expected name, an object inside, else 400 with no body | A typed `Json<T>` answers 422 with serde's text. |
| java.04 | Jackson coerces a number or boolean to a `String` field | turn the JSON scalar into its text | `{"username":12345}` registers a user named `12345` (probe `field-wrong-type`, local proof). Not checked: a float such as `1.0`; the corpus sends none. |
| java.05 | `@NotBlank`, Hibernate `@Email` (empty is valid, `a@b` is valid) | `blank()` and `is_email()`; collect `{"errors":{"field":["..."]}}` in the validators' order | Messages: `can't be empty`, `should be an email`, `duplicated email`. |
| java.06 | `@RequestParam int` | Spring's conversion: all whitespace removed, `0x` and `#` hex, int32 range, else 400; empty is the default | `limit=abc` is 400 with no body, not 422. |
| java.07 | `new Page(offset, limit)` | limit above 100 is 100, below 1 is 20; a negative offset is 0 | Probes `pagination`. |
| java.08 | `ArticleData` getters, `getCursor()` included | answer `id` and `cursor: {"data": updatedAt}` with every article and comment | Jackson writes every getter. |

Calibrated: JDK 17 output, Spring Boot 2.6.3 (Java 11 in the rig).
