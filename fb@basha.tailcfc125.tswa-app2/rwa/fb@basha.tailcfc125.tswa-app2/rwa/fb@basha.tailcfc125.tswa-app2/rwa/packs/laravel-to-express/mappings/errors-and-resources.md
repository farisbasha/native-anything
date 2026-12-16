# Exception handler and API resources

| Laravel | Express | Why |
|---|---|---|
| `Handler::render` / `renderable()` for `ModelNotFoundException` | One error middleware that maps thrown objects to status and body | Throw typed errors (`HttpError`, `ValidationError`) from handlers and routes, render once. |
| `firstOrFail()` | Look up, throw the 404 | Message `Resource not found.` in the sample. |
| `ValidationException` | 422, see `validation.md` | |
| `AuthorizationException` | 403 | |
| `ThrottleRequestsException` | 429 `Too Many Requests.` with `Retry-After` | |
| Any other exception, debug off | 500 `{"message": "Server Error"}` | Never print the stack. |
| `JsonResource` + `$wrap` | A function per resource returning the object; wrap key in the caller | `$wrap = 'article'` means `{"article": {...}}`. |
| `$this->when($user !== null, ...)` | Add the key only when the caller is signed in | The key is absent, not `false`. |
| `ResourceCollection::with()` | Add the extra top-level key (`articlesCount` is the size of the page, not the total) | Port the bug as it is; change it after parity. |
| `Carbon` in `toArray` | A formatter used by every resource | One place to match the format. |
| Pretty-printed JSON in error bodies | Compact JSON | The comparator parses JSON; whitespace is not behaviour. |

Evidence: [error middleware](../../../examples/api-laravel-express/express/src/app.ts),
[resources](../../../examples/api-laravel-express/express/src/resources.ts),
[response comparison in the report](../../../examples/api-laravel-express/results/laravel-vs-express/findings.json).
