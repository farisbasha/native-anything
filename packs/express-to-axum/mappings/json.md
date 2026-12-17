---
when: phase=port|fix, mode=api, area=handlers|serialization
level: must
check: G16
evidence: examples/api-express-to-axum/port/src/js.rs
---
# JavaScript values in Rust

The original is JavaScript with no validation layer: any JSON reaches the handler and JavaScript's rules decide.
Keep those rules; do not tighten them with Rust types until the report is green.

| id | Express | Axum | Why |
|---|---|---|---|
| json.01 | `req.body.user` of any shape | `serde_json::Value` (feature `preserve_order`) and small accessors, not `#[derive(Deserialize)]` structs | A typed struct refuses `{"username":12345}` with serde's text; the original goes on and answers 422 `Email already exists.. try logging in` (probe `field-wrong-type`). |
| json.02 | `if (!title)` | a `truthy` helper: missing, `null`, `false`, `0`, `""` are false; `{}` and `[]` are true | Option-based checks treat `""`, `0` and `false` as present. |
| json.03 | `res.json(model)` | write each key as the original's JSON has it, `Option::None` as `null` | serde's field names are snake_case and `skip_serializing_if` drops keys. Seeded defects `followers-count-snake-case`, `null-bio-dropped`. |
| json.04 | one number type | numbers kept as f64 semantics: `-0` prints `0`; integers beyond 2^53 are a known gap (the port prints them in exponent form) | The answer echoes request numbers (`quirks/12`). |
| json.05 | `for (const tag of tagList)` | arrays give their items, a string gives its code points, anything else is `tagList is not iterable` | `"tagList":"abc"` is accepted and echoed as `"abc"` (`quirks/06`). |
| json.06 | `String.prototype.trim`, `toLowerCase`, `/\W\|_/g` | JavaScript's whitespace set (U+FEFF yes, U+0085 no); one `-` per UTF-16 unit | `Héllo Wörld_x` slugs to `h-llo-w-rld-x`; an emoji becomes two dashes. |
| json.07 | `res.json` sets `application/json; charset=utf-8` | set the same header on every JSON answer | The comparator reads the media type only, but other clients read the charset. |

No rule here covers decimals or date-only values: the original has no such column.

Calibrated: Node 22.24, serde_json 1.
