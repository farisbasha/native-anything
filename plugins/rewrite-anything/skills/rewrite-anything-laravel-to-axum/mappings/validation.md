---
when: phase=port|fix, mode=api, area=handlers|validation
level: must
check: G16
evidence: examples/api-laravel-to-axum/port/src/validate.rs
---
# Form requests, input and the validator in Rust

Port the validator's decisions from `Illuminate\Validation\Validator` 9.17 and the messages from
`lang/en/validation.php`. Every 422 of the original lists every message, so order and duplicates matter.

| id | Laravel | Axum | Why |
|---|---|---|---|
| valid.01 | `input()`: `json()` when the content type contains `/json` or `+json` (bad JSON is no input, a scalar is `[0 => scalar]`), a form for other bodies, the query for GET; the query fills the keys the body lacks | read the raw body and build the same map; never `Json<T>` | Axum's extractor answers 400 or 422 itself; the original answers "field is required". |
| valid.02 | `TrimStrings` and `ConvertEmptyStringsToNull` on every string; the except list matches the dotted key | trim nested values (so `user.password` is trimmed), keep only a top-level `password` as sent | The Express port of this original kept every `password` key (read in `TransformsRequest::cleanArray`). |
| valid.03 | a rule runs when the key is present or the rule is implicit; a blank string runs only implicit rules; `sometimes`, `nullable` | the same checks before each rule | `?tag=` is null after the middleware, present, and fails `string`. |
| valid.04 | `unique` is skipped once the attribute has a message; an array value binds its first scalar | the same | `{"username": 12345}` answers only "must be a string". |
| valid.05 | after a failed implicit rule the attribute stops; `MessageBag` adds a message once per attribute | `stop` after a failed `required*`; skip duplicates | `Password::min(8)` adds its own "must be a string", which the bag drops. |
| valid.06 | `max`, `min`: numbers with a numeric rule, arrays by count, else `mb_strlen`; the message by the rules (`getAttributeType`) | `php::size` and one message per type | `password: ["p"]` is "at least 8 characters". |
| valid.07 | `integer`: `filter_var(FILTER_VALIDATE_INT)` | no leading zeros, optional sign, `true` and `5.0` pass, `1e2` and `1.5` fail | `?limit=007` is a 422 in the original. |
| valid.08 | `url`: the pattern of `validateUrl` (from Symfony) | the same pattern in `regex` with `(?ix)`, PHP's `$` as `\n?\z` | Checked by the probes of `PUT /api/user`. `email` is RFCValidation (egulias); the port uses a simpler pattern (not covered). |
| valid.09 | the 422 body: the first message plus "(and N more errors)", then `errors` by attribute in rule order | `serde_json` with `preserve_order` | 81 of the original's 403 recorded answers are 422s. |
| valid.10 | `prepareForValidation` derives `slug` from a string title; the update request ignores the current article in `unique` | derive it before validating; `Str::slug` transliterates (the port strips marks only) | Two titles with one slug answer 422 `The slug has already been taken.` |

Calibrated: Laravel 9.17, PHP 8.1.
