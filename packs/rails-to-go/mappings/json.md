---
when: phase=port|fix, mode=api, area=global|requests|render
level: must
check: G16
evidence: examples/api-rails-to-go/port/src/val.go
---
# Ruby values and ActiveSupport JSON in Go

The views write keys in jbuilder's order, the request values keep their Ruby types (a Hash with its order, `5` and
`5.0`), and ActiveSupport's encoder has its own escapes and time format. Go maps have no order and `encoding/json`
decodes every number into `float64`.

| id | Rails | Go | Why |
|---|---|---|---|
| json.01 | a JSON body becomes a Hash in the order sent; `inspect` of a Hash or Array (a String column that receives one) prints `{"a" => 1}` with Ruby's number text | decode with `json.Decoder.Token` and `UseNumber` into an ordered type (`*Obj`), numbers as `json.Number`; answers are written from the ordered type | `map[string]any` loses the order and `float64` turns `5` into `5.0` or `5e+00`. The proof compares bodies by key, not key order (planted defect `views-go-map-key-order`, missed), but a client reading text sees it. |
| json.02 | an empty list is `[]` | make every list with `make([]any, 0)`; the encoder writes a nil slice as `null`, as `encoding/json` does | Planted defect `liked-ids-nil-slice`. |
| json.03 | ActiveSupport writes times as UTC with three digits, cut, and `Z` | format from the column's text (`2026-12-01T10:00:00.123Z`); never `time.RFC3339` or `RFC3339Nano` | RFC 3339 keeps up to nine digits and drops trailing zeros (planted defect `times-rfc3339nano`). |
| json.04 | `json.user do ... end` with a nil record writes no key; a `nil` attribute writes `null` | set the key only when the partial has a record; never `omitempty` on an attribute | `omitempty` drops a `null` the original writes (planted defect `last-reply-login-omitempty`). |
| json.05 | ActiveSupport escapes `&`, `<`, `>`, U+2028 and U+2029 as `\uXXXX` | the escaping `json.Marshal` gives a string | It is the same set, so no custom formatter is needed (the Axum port needs one). |

Calibrated: Rails 8.0.3 (ActiveSupport JSON), Go 1.26.
