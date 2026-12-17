---
when: phase=port|fix, mode=api, area=global|requests|errors
level: should
check: review
evidence: examples/api-spring-to-go/port/src/queries.go
---
# Spring Boot to Go: JSON out

How Jackson's output maps to `encoding/json`: field names, null versus omitted, time formats, numbers and the media
type. "Seen in" names the request of the proof, the unit test or the seeded defect that shows each row.

| id | Spring (Jackson) | Go (`encoding/json`) | Why | Seen in |
|---|---|---|---|---|
| json.01 | getter names (`getFavoritesCount` is `favoritesCount`) | a response struct per shape, each field tagged `json:"favoritesCount"` | An untagged field keeps its Go name (`FavoritesCount`). | every JSON answer |
| json.02 | every getter is written, also helpers like `getCursor()` and the internal `id` | copy them into the struct (`Cursor cursorJSON \`json:"cursor"\``) | The original's body is the reference, not the RealWorld spec. | every article and comment answer |
| json.03 | a `null` field is written as `null` (no `@JsonInclude(NON_NULL)`) | a pointer (`*string`) without `omitempty` | `omitempty` drops the key; a plain `string` writes `""` where the original writes `null`. | not reached: no answer of this original holds a `null` (keep the rule for services whose answers do) |
| json.04 | an empty `List` is `[]` | start every list as `[]T{}`; sqlc's `:many` returns a nil slice when there are no rows | A nil slice encodes as `null`. | `feed/03-feed-for-new-user-returns-empty`, `favorites/05`; `TestEmptyListsAreArrays` |
| json.05 | Joda `DateTime` with `ISODateTimeFormat.dateTime().withZoneUTC()` | `time.UnixMilli(ms).UTC().Format("2006-01-02T15:04:05.000Z")` | `time.RFC3339Nano` drops trailing zeros (`.17Z` for `.170Z`). | `TestIsoMillisKeepsTrailingZeros` (the proof masks timestamps; defect `time-format-trailing-zeros` is an expected miss) |
| json.06 | Spring Boot's error page timestamp (an offset date-time) | `Format("2006-01-02T15:04:05.000") + "+00:00"` | The page writes `+00:00`, not `Z`. | `TestBootErrorPage` |
| json.07 | `MappingJackson2HttpMessageConverter`: `application/json` | `w.Header().Set("Content-Type", "application/json")` before `WriteHeader` | No charset; set it on every JSON answer, including errors. | `TestBootErrorPage` (the proof compares media types without parameters; defect `content-type-charset` is an expected miss) |
| json.08 | Jackson does not escape HTML characters | `enc.SetEscapeHTML(false)` | `encoding/json` writes `<` for `<` by default. A parsed comparison hides it; a raw one does not. | `TestJSONIsNotHTMLEscaped` (bodies are compared parsed) |
| json.09 | key order of a `Map` (`LinkedHashMap` in the validation error) | a type with an ordered `MarshalJSON` (`FieldErrors`) | A Go map encodes its keys sorted. | `flow/08c-create-article-empty-fields`, `TestFieldErrorsKeepValidationOrder` |
| json.10 | `long` counts and ids | `int64` | Numbers stay numbers; never encode a count as a string. | every `favoritesCount` and `articlesCount`; defect `favorite-count-off` |

## Numbers and decimals

The RealWorld original has no decimal or money field, so this pack has no measured rule for `BigDecimal`. What the
port did for numbers coming in is `requests.02` in [requests.md](requests.md): keep the text of a JSON number
(`json.Number`) where Jackson coerces it to a `String`. A service with `BigDecimal` fields needs its own rows, checked
against the original's real answers (scale, trailing zeros, `WRITE_BIGDECIMAL_AS_PLAIN`); do not infer them from here.

Evidence: [queries.go](../../../examples/api-spring-to-go/port/src/queries.go), [http.go](../../../examples/api-spring-to-go/port/src/http.go),
the [proof report](../../../examples/api-spring-to-go/results/proof-report.v0.json). Versions: Jackson 2.13 (Spring Boot
2.6.3), Go 1.26 (**calibrated**).
