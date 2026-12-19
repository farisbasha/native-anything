---
when: phase=scaffold|port|fix, mode=api, area=global|routing|errors
level: must
check: G16
evidence: examples/api-django-to-go/port/src/django.go
---
# Django URL resolution and django-ninja answers on net/http

| id | Django | Go | Why |
|---|---|---|---|
| routing.01 | one URL pattern per path (`config/urls.py`, each app's `router`); ninja's `PathView._not_allowed` answers 405 `Method not allowed` (`text/html`) with `Allow` from a Python `set` of the pattern's methods, so in no fixed order | register each pattern on `http.ServeMux` WITHOUT a method (`/api/articles/{slug}`) and dispatch `r.Method` inside its handler; write the 405 yourself; any order of `Allow` will do, the judge compares it as a set | A method pattern (`PUT /api/articles/{slug}`) takes `PUT /api/articles/feed`, where Django answers 405; the mux's own 405 is `text/plain` (Go 1.26 `server.go`, `findHandler`). Planted defect `mux-405-plain-text`. |
| routing.02 | Django matches the decoded `PATH_INFO` and never cleans it: `%2F` is a separator, `//` and `.` segments are not found | a resolver in front of the mux: an unclean path is Django's 404 page; clear `r.URL.RawPath` before matching; ask `mux.Handler(r)` first, then let `mux.ServeHTTP` fill `r.PathValue` | The mux redirects an unclean path with a 307 (`findHandler`) and matches `%2F` inside a segment; `mux.Handler` alone leaves `PathValue` empty. |
| routing.03 | an unknown path is Django's HTML 404 page (Django 5.2.1 `django/views/defaults.py`: `ERROR_PAGE_TEMPLATE` with `Not Found` and `The requested resource was not found on this server.`) for every method | the resolver answers the page when `mux.Handler` returns the empty pattern | `http.NotFound` writes `404 page not found` as text. Planted defect `mux-404-plain-text`. |
| routing.04 | the exception handlers of `config/urls.py`: `ResourceNotFound` 404, `AuthorizationError` 403 named after the URL (`_resource_from_path`), `HttpError` 401, validation 422 | one `*Reply` type that is also an `error`, so a helper deep in a view returns the 404 or 422 Django raises there; the 403 reads `r.URL.Path` | A 403 on `DELETE /api/articles/x/comments/1` is `comment`, whatever the code that refused it. |
| routing.05 | anything unhandled (a database error, jwt-ninja's `APIError`, a negative slice, a 409 from a route that lists only 200 and 404) | every `error` that is not a `*Reply` is Django's HTML 500 page, logged with `log/slog` | The original's recorded answers have Django's 500 page for garbage tokens and negative pagination. |
| routing.06 | `HttpResponse(status=204)` for deletes | an empty body with `Content-Type: text/html; charset=utf-8` | Go keeps `Content-Type` on a 204 (`transfer.go`, `suppressedHeadersNoBody` drops only the length headers), so the content type is compared as sent. |

Read at the tags: Django 5.2.1 `django/views/defaults.py`, django-ninja v1.4.1 `ninja/operation.py`, Go 1.26 `net/http/server.go` and `transfer.go`.

Calibrated: Django 5.2.1, django-ninja 1.4.1, Go 1.26.
