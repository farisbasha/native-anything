---
when: phase=scaffold|port|fix, mode=api, area=global|routing|errors
level: must
check: G16
evidence: examples/api-django-to-axum/port/src/main.rs
---
# Django URL resolution and django-ninja errors in Axum

| id | Django | Axum | Why |
|---|---|---|---|
| routing.01 | one URL pattern per path, no trailing-slash match, no `APPEND_SLASH` redirect for the API | exact paths; an unknown path is Django's HTML 404 page (`text/html; charset=utf-8`) for every method | `/api/tags/` is a 404 page in the original, not JSON. |
| routing.02 | a known path with another method: the view's 405 `Method not allowed`, `Allow` = the pattern's methods joined by `, ` | a fallback for both `.fallback` and `.method_not_allowed_fallback` that leaves its `Allow` in a private header; an outer layer replaces Axum's `Allow` with it | Axum adds its own `Allow` after the fallback (PORT-LOG entry 3). `PUT /api/articles/feed` is a 405 with `Allow: GET`: the feed pattern takes the path before `{slug}`. |
| routing.03 | route dependencies run before the body: `auth=TokenAuth()` first | read the token first, then the body | Without a token, a bad body is still 401 (PORT-LOG entry 2). |
| routing.04 | the four exception handlers of `config/urls.py`: `ResourceNotFound` 404, `AuthorizationError` 403, `HttpError`, validation 422 | one `Reply` type: JSON with `application/json; charset=utf-8`, HTML pages, and a 403 rendered by an outer layer | `_resource_from_path` names the 403 after the URL (`article`, `comment`, `profile`), not after the call site. |
| routing.05 | anything unhandled (a database error, `APIError`, a negative slice, a 409 from a route that lists only 200 and 404) | Django's HTML 500 page, exactly | 29 of the original's 401 recorded answers are this page. |
| routing.06 | `HttpResponse(status=204)` for deletes | an empty body with `text/html; charset=utf-8` | The content type of a 204 is compared. |

Calibrated: Django 5.2.1, django-ninja 1.4.1, axum 0.8.9.
