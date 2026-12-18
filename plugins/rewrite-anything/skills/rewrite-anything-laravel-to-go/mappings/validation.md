---
when: phase=port|fix, mode=api, area=handlers|validation
level: must
check: G16
evidence: examples/api-laravel-to-go/port/src/validate.go
---
# Form requests, input and the validator in Go

Port the validator's decisions from `Illuminate\Validation\Validator` 9.17 (`isValidatable`,
`presentOrRuleIsImplicit`, `shouldStopValidating`) and the messages from `lang/en/validation.php` of the original.
Every 422 lists every message, so order and duplicates matter. No Go validation library has these semantics.

| id | Laravel | Go | Why |
|---|---|---|---|
| valid.01 | `input()`: `json()` when the content type contains `/json` or `+json` (bad JSON is no input, a scalar is `[0 => scalar]`), a form for `x-www-form-urlencoded`, the query for GET; the query fills the keys the body lacks | read the raw body once and build the same ordered map | Decoding into a struct answers 400 itself; the original answers "field is required". |
| valid.02 | `TrimStrings` (Unicode `\s` and U+FEFF) and `ConvertEmptyStringsToNull` on every string; the except list matches the dotted key | trim nested values (so `user.password` is trimmed), keep only a top-level `password` as sent | `TransformsRequest::cleanArray` passes `user.password`. |
| valid.03 | a rule runs when the key is present or the rule is implicit; a blank string runs only implicit rules; `sometimes`, `nullable` | the same gates before each rule | `?tag=` is null after the middleware, present, and fails `string`. |
| valid.04 | `unique` is skipped once the attribute has a message; an array value binds its first scalar | the same | `{"username": 12345}` answers only "must be a string". |
| valid.05 | after a failed implicit rule the attribute stops; the `MessageBag` keeps a message once per attribute | stop after a failed `required*`; skip duplicates | `Password::min(8)` adds its own "must be a string", which the bag drops. |
| valid.06 | `max`, `min`: numbers with a numeric rule, arrays by count, else `mb_strlen`; the message by the attribute's rules | `size()` and one message per type | `password: ["p"]` is "at least 8 characters". |
| valid.07 | `url`: the pattern of `validateUrl` (from Symfony), compiled with `ixu` | copy it from the vendor folder, strip what PCRE's `x` ignores (`flattenExtended`), `(?i)`, PHP's `$` as `\n?\z` | RE2 has no `x` flag. `email` is egulias RFCValidation; the port uses a simpler pattern (not covered). |
| valid.08 | the 422 body: the first message plus "(and N more errors)", then `errors` by attribute in rule order | an ordered error list, never `map[string][]string` | 81 of the original's recorded answers are 422s. |
| valid.09 | `prepareForValidation` derives `slug` from a string title with `Str::slug`; the update request ignores the current article in `unique` | derive it before validating; `Str::slug` transliterates with voku/portable-ascii (the port: NFKD, marks dropped, a few Latin letters) | Two titles with one slug answer 422 `The slug has already been taken.` |
| valid.10 | `integer` is `filter_var(FILTER_VALIDATE_INT)`; `(int)` takes a numeric prefix | `filterInt` (no leading zeros, `true` and `5.0` pass) and `intPrefix` | `?limit=007` is a 422; `comments/12abc` finds comment 12. |

Calibrated: Laravel 9.17, PHP 8.1.
