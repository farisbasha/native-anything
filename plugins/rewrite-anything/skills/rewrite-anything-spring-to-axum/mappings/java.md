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
| java.04 | Jackson gives a `String` field the source text of a number or boolean | read each field as `RawValue` and keep a number's exact text | `1.50` stays `1.50` and `1E2` stays `1E2`; serde_json's `arbitrary_precision` rewrites `1E2` as `1e+2` (PORT-LOG entry 6). |
| java.05 | `@NotBlank` (`trim().length() > 0`), Hibernate `@Email` (empty and `a@b` are valid) | `blank()` trims only characters up to U+0020, as Java's `String.trim`; collect `{"errors":{"field":[...]}}` in the validators' order | A no-break space is a valid username in the original; Rust's `trim` would make it blank (PORT-LOG entry 6). |
| java.06 | `@RequestParam int` | the first of repeated values, Spring's conversion (whitespace removed, `0x` and `#` hex, int32), else 400; empty is the default; a `String` parameter joins repeated values with `,` | `limit=1&limit=2` is 1, not a 400 (PORT-LOG entry 5). |
| java.07 | `new Page(offset, limit)` | limit above 100 is 100, below 1 is 20; a negative offset is 0 | Probes `pagination`. |
| java.08 | `ArticleData` getters, `getCursor()` included | answer `id` and `cursor: {"data": updatedAt}` with every article and comment | Jackson writes every getter. |
| java.09 | Jackson reads one JSON value and ignores what follows (`FAIL_ON_TRAILING_TOKENS` off) | take the first value of a `serde_json::Deserializer` stream | `serde_json::from_slice` refuses trailing text: a 400 where the original accepts the body. |

Calibrated: JDK 17 output, Spring Boot 2.6.3 (Java 11 in the rig).
