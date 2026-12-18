---
when: phase=port|fix, mode=api, area=handlers|validation
level: must
check: G16
evidence: examples/api-spring-to-ktor/port/src/main/kotlin/realworld/Java.kt
---
# Java behaviour on the same JVM

Kotlin runs on the JVM, so the original's own classes are there: call them instead of rewriting them (the Go and
Rust ports of this original had to reimplement `HashSet` order and `String.hashCode`). Watch for the Kotlin
standard library functions that look like Java's and are not. Evidence: the port and the requests named in each row.

| id | Spring | Ktor | Why |
|---|---|---|---|
| java.01 | `new HashSet<>(tagList)`: tags stored and answered in hash order | `java.util.HashSet(list).toList()` | Kotlin's `toSet()` and `distinct()` keep insertion order (defect `tags-in-request-order`). |
| java.02 | `@NotBlank` is `trim().length() > 0`: Java's `String.trim` drops chars up to U+0020 only | `v.trim { it <= ' ' }` | Kotlin's `String.trim()` drops every whitespace character, a no-break space included (`edge/19`). |
| java.03 | `Article.toSlug` with a `java.util.regex` pattern | Kotlin `Regex` with the same pattern text | On the JVM, Kotlin's `Regex` is `java.util.regex`; the pattern needs no translation. |
| java.04 | `@RequestParam int`: the first of repeated values; whitespace removed, `0x`, `#` hex, int32, else 400; a `String` parameter joins repeated values with `,` | remove `Character.isWhitespace` chars, then `Integer.decode` for hex, `Integer.valueOf` else | `limit=010` is 10 (not octal), `limit=1%200` is 10 (`edge/09` to `edge/14`, `edge/25`, `edge/32`). |
| java.05 | `new Page(offset, limit)`: limit above 100 is 100, below 1 is 20; a negative offset is 0 | the same three branches | Probes `pagination`. |

Calibrated: JDK 25 (port) against JDK 11 (original).
