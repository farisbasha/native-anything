---
when: phase=plan|port|fix
evidence: packs/laravel-to-express/mappings
---
# Laravel: leaving (the original is Laravel)

Behaviour Laravel gives for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep the 422 validation body
- level: must
- check: G16

A failed `FormRequest` or `validate()` is 422 `{"message": ..., "errors": {"field": ["..."]}}`. The `message` is the
first error plus `(and N more errors)`. A failed `required` hides the other messages for that field.
Do: port the messages and the rule order (packs/laravel-to-express/mappings/validation.md).
Don't: answer 400, or list every failing rule after a failed `required`.

## keep.02 Keep the wrapper of API Resources
- level: must
- check: G16

A `JsonResource` wraps its output in `data` unless `$wrap` or `withoutWrapping()` changes it. A paginated collection
adds `links` and `meta`. `$this->when(...)` leaves the key out, not `false`.
Do: read every resource's `$wrap` and `toArray` (packs/laravel-to-express/mappings/errors-and-resources.md).
Don't: return the bare object where the original returns `{"data": ...}`.

## keep.03 Keep input cleaning
- level: must
- check: G16

`TrimStrings` trims strings and `ConvertEmptyStringsToNull` turns `""` into `null`, in body and query, before any rule.
Do: clean input once, before validation (routing-and-middleware.md, global middleware row).
Don't: validate raw input; `required` then passes on `" "`.

## keep.04 Keep the 404 and 405 answers
- level: should
- check: review

An unknown URL is 404 and a known URL with the wrong method is 405 with `Allow` and Laravel's message. Copy both
bodies from the original's answers (routing-and-middleware.md).

## keep.05 Keep Eloquent's date format and hidden fields
- level: should
- check: review

Eloquent serializes dates as `2026-12-16T10:00:00.000000Z` and leaves out `$hidden` attributes
(examples/api-laravel-express/express/MAPPING.md, D4).

## keep.06 Keep the paginator's keys
- level: should
- check: review

`paginate()` returned as JSON has `current_page`, `data`, `per_page`, `total`, `last_page` and link fields.

## keep.07 Know that Accept changes the answer
- level: should
- check: review

Without `Accept: application/json` Laravel may answer HTML or a 302 (MAPPING.md, D3). Waive it or keep it.
