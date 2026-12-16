---
when: phase=port|fix, mode=api, area=validation|forms
level: should
check: review
evidence: examples/api-laravel-express/express/src/validation.ts
---
# Validation: FormRequest to Express

`FormRequest::rules()` has behaviour that a schema library does not copy by default. Clients and tests depend
on the exact messages and on which rule fires when a value is `null`, so port the semantics, not only the
constraints. The sample port wrote a small validator for this (about 200 lines).

| id | Laravel | Express | Why |
|---|---|---|---|
| validation.01 | `validationData()` returns `Arr::wrap($this->input('user'))` | Validate the wrapped object, then read from it | A missing or scalar `user` is an empty or one-element input, not a 400. |
| validation.02 | `prepareForValidation()` (slug from title) | Derive the field before validating, drop it when the source is not a string | The rule `required_with:title` depends on it. |
| validation.03 | `required`, `sometimes`, `nullable` | Implement their exact order: absent keys skip rules unless implicit, `sometimes` skips absent keys, `nullable` skips `null` | `null` on a non-nullable `string` is the error "must be a string". |
| validation.04 | Several failing rules on one field | Collect every message, but stop after a failed implicit rule | Laravel's `shouldStopValidating`: `required` failing hides the other messages for that field. Found by the parity run. |
| validation.05 | 422 body | `{"message": "<first> (and N more errors)", "errors": {field: [...]}}` | Singular "error" when N is 1. |
| validation.06 | Attribute names in messages | `tagList.0` is printed `tag list.0` | Laravel snake-cases the key and replaces `_` with a space. |
| validation.07 | `Rule::unique('users','email')->ignore($id)` | One query per value, excluding the current row on update | Compare case and collation rules of the old database, see `migrations.md`. |
| validation.08 | `Password::min(8)` | Length check with the `min.string` message | No other default rules. |
| validation.09 | `email`, `url` | A pattern and `URL` parsing | Not identical to Laravel's libraries. The generated probes show differences. |
| validation.10 | Order of checks in a controller | Auth, then validation, then lookup (404), then policy (403) | Validation runs before the lookup, so an invalid body on a missing article is 422, not 404. |

Evidence: [validator](../../../examples/api-laravel-express/express/src/validation.ts),
[unit tests with Laravel's messages](../../../examples/api-laravel-express/express/test/port.test.ts),
[the finding that led to the stop rule](../../../examples/api-laravel-express/results/laravel-vs-express/findings.json).
