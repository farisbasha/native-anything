---
when: phase=port|fix, mode=api, area=global|requests|validation
level: must
check: G16
evidence: examples/api-laravel-to-go/port/src/phpjson.go
---
# PHP arrays and json_encode in Go

A PHP array keeps insertion order and is a list or a map at the same time. Go maps do not keep order, and
`encoding/json` has other defaults. Source: PHP 8.1 `json_decode`/`json_encode` manual pages, Symfony `JsonResponse`.

| id | Laravel (PHP) | Go | Why |
|---|---|---|---|
| json.01 | `json_decode($body, true)` keeps the keys in the order sent; a repeated key keeps its first position and last value | decode with `json.Decoder.Token` into an ordered type (`*Obj`), numbers as `json.Number` | `map[string]any` loses the order of `tagList` sent as an object and of every echoed key. |
| json.02 | a number without fraction is an `int`, else a `float` (`5.0` stays a float) | keep the text (`json.Number`) and decide per use (`isPHPInt`) | `filter_var` and `(int)` treat `5` and `5.0` differently. |
| json.03 | `json_encode` writes keys in insertion order: the order of the resource's `toArray()` and of the validator's messages | write answers from the ordered type, never from a Go map | The proof compares bodies by key (key order is not compared: planted defect `validation-errors-go-map`, missed); a client that reads text sees it. |
| json.04 | an empty PHP array encodes as `[]`, also where a map is meant | encode an empty `*Obj` as `[]` | `{}` and `[]` are different JSON types. |
| json.05 | an empty relation or collection is `[]` | start every list as `[]any{}`; a nil slice encodes as `null` | Planted defect `taglist-nil-slice`. |
| json.06 | `json_encode` escapes `/` as `\/` and non-ASCII as `\uXXXX`; it leaves `<`, `>`, `&` alone | write strings yourself (`encodeString`) | `encoding/json` escapes `<>&` and writes UTF-8 (planted defect `json-html-escaped`, missed: bodies are compared parsed). |

Calibrated: PHP 8.1, Go 1.26.
