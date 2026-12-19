---
when: phase=port|fix, mode=api, area=global|headers
level: must
check: G16
evidence: examples/api-django-to-go/port/src/django.go
---
# Response headers: Django's middleware as a net/http middleware

`MIDDLEWARE` in `config/settings.py` adds headers to every answer, the 404, 405 and 500 pages included. Read at the
tags: Django 5.2.1 `django/middleware/security.py` (`headers.setdefault` for nosniff, `Referrer-Policy`,
`Cross-Origin-Opener-Policy`), `django/middleware/clickjacking.py` ("Don't set it if it's already in the response"),
`django/conf/global_settings.py` (`X_FRAME_OPTIONS = "DENY"`, the three `SECURE_*` defaults),
`django/contrib/sessions/middleware.py` (`patch_vary_headers(response, ("Cookie",))` when the session was accessed), and
django-cors-headers 4.3.1 `corsheaders/middleware.py` (`patch_vary_headers(response, ("origin",))` on every answer, the
origin headers only with an `Origin`). The same table as `packs/django-to-axum/mappings/headers.md`, applied the Go way.

| id | Django | Go | Why |
|---|---|---|---|
| headers.01 | `SecurityMiddleware` and `XFrameOptionsMiddleware`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Cross-Origin-Opener-Policy: same-origin`, `X-Frame-Options: DENY`, each only when the answer has none | one `func(http.Handler) http.Handler` around the resolver (outside the mux), whose `ResponseWriter` wrapper sets them in `WriteHeader` with set-if-absent | Wrapped around each route instead, the 404 page answered outside the routes has none (planted defect `middleware-inside-mux`). |
| headers.02 | `CorsMiddleware` (`CORS_ORIGIN_ALLOW_ALL = True`): `Vary: origin` on every answer, `Access-Control-Allow-Origin: *` only with an `Origin`; a preflight is answered before the view (`check_preflight`) | the same wrapper: `patchVary(h, "origin")`, the `*` when the request has an `Origin` | `Vary` is compared as a set of names. The corpus sends no `Origin`: the `*` is ported from the source, not proven (planted defect `cors-origin-not-echoed`, predicted missed); the port has no preflight answer. |
| headers.03 | `list_articles` reads the lazy `request.user`: `SessionMiddleware` adds `Vary: Cookie` to its answers, a 500 too, not to ninja's 422 for a bad query | the list view checks the query first, then runs the view and sets `Reply.Vary = "Cookie"` on whatever it answers | Planted defect `vary-cookie-dropped`. |

Calibrated: Django 5.2.1, django-cors-headers 4.3.1, Go 1.26.
