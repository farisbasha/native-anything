---
when: phase=port|fix, mode=api, area=global|errors|resources
level: should
check: review
evidence: examples/api-laravel-express/express/src/app.ts
---
# Exception handler and API resources

| id | Laravel | Express | Why |
|---|---|---|---|
| errors.01 | `Handler::render` / `renderable()` for `ModelNotFoundException` | One error middleware that maps thrown objects to status and body | Throw typed errors (`HttpError`, `ValidationError`) from handlers and routes, render once. |
| errors.02 | `firstOrFail()` | Look up, throw the 404 | Message `Resource not found.` in the sample. |
| errors.03 | `ValidationException` | 422, see `validation.md` | |
| errors.04 | `AuthorizationException` | 403 | |
| errors.05 | `ThrottleRequestsException` | 429 `Too Many Requests.` with `Retry-After` | |
| errors.06 | Any other exception, debug off | 500 `{"message": "Server Error"}` | Never print the stack. |
| errors.07 | `JsonResource` + `$wrap` | A function per resource returning the object; wrap key in the caller | `$wrap = 'article'` means `{"article": {...}}`. |
| errors.08 | `$this->when($user !== null, ...)` | Add the key only when the caller is signed in | The key is absent, not `false`. |
| errors.09 | `ResourceCollection::with()` | Add the extra top-level key (`articlesCount` is the size of the page, not the total) | Port the bug as it is; change it after the port passes. |
| errors.10 | `Carbon` in `toArray` | A formatter used by every resource | One place to match the format. |
| errors.11 | Pretty-printed JSON in error bodies | Compact JSON | The comparator parses JSON; whitespace is not behaviour. |

Evidence: [error middleware](../../../examples/api-laravel-express/express/src/app.ts),
[resources](../../../examples/api-laravel-express/express/src/resources.ts),
[response comparison in the report](../../../examples/api-laravel-express/results/laravel-vs-express/findings.json).
