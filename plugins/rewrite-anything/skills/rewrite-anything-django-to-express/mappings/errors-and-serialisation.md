# Error handlers and serialisation

`config/urls.py` registers four handlers on the `NinjaAPI`. Everything they do not catch falls through to
Django's HTML pages. Port both halves.

| Source | Target | Why |
|---|---|---|
| `@api.exception_handler(Http404)` with `ResourceNotFound(resource)` | `404 {"errors": {"<resource>": ["not found"]}}` | `profile`, `article`, `comment`. The resource name is chosen at the call site (`get_or_404(Model, "article", ...)`). |
| `AuthorizationError` | `403 {"errors": {"<resource>": ["forbidden"]}}` | The key comes from the URL (`/comments/` first, then `/profiles/`, then `/articles/`), not from the call site. `DELETE /articles/x/comments/1` forbidden says `comment`. |
| `HttpError` with status 401 | `401 {"errors": {"token": ["is missing"]}}` | Raised when no usable `Authorization` header is present. |
| `HttpError` other status | `{"detail": "<message>"}` | `400 Cannot parse request body`. |
| `return 409, None` from a route that lists 409 in `response=` | `409` with the JSON body `null` | Follow when already following, unfollow when not following. |
| `return 409, {...}` from a route that does not list 409 | Unhandled error: HTML 500 | `POST /articles/x/favorite` twice is a `ConfigError` in OLD. Copy it, then decide whether to fix. |
| Unhandled exception (`IntegrityError` on `PUT /user`, `setattr(article, "title", None)`, negative slice) | HTML 500 `<h1>Server Error (500)</h1>`, `Content-Type: text/html` | Django's `server_error` view. Log the exception, send the same page. |
| `HttpResponse(status=204)` | `204`, empty body, `Content-Type: text/html; charset=utf-8` | Django's default content type for an empty response. |
| `datetime` in a schema | `toISOString()` | `DjangoJSONEncoder` prints UTC with milliseconds and `Z`: `2026-12-16T03:41:17.125Z`. Measured, not assumed. |
| `ModelSchema` field with `Field(alias="summary")` | Rename on output (`summary` to `description`, `content` to `body`) | Output uses the alias. Input uses the same alias. |
| `bio`/`image` validators `v or None` | `bio \|\| null` | `''` prints as `null`. |
| `tagList: sorted(t.name ...)` | Sort by code point in JS | Database collation order can differ. |
| `ArticleListOutSchema(body=Field(exclude=True))` | Leave `body` out of list items | A list item has no `body`. |
| JSON key order | Do not care | The comparator is structural. Python `json.dumps` spaces and `\u` escapes differ from `JSON.stringify` and do not matter. |

## Calibrated

Django 5.2.1, django-ninja 1.4.1. Evidence: [errors.ts](../../../examples/api-django-express/express/src/errors.ts),
[resources.ts](../../../examples/api-django-express/express/src/resources.ts),
[app.ts](../../../examples/api-django-express/express/src/app.ts) and the response diff in
[the report](../../../examples/api-django-express/results/django-vs-express/report.html).
