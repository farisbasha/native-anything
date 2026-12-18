---
when: phase=port|fix, mode=api, area=global|headers
level: must
check: G16
evidence: examples/api-django-to-fastapi/port/app/main.py
---
# Response headers: Django's middleware in the port

Each `MIDDLEWARE` entry adds headers to every answer, the 404, 405 and 500 pages included. Django 5.2 defaults: `SecurityMiddleware` sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Cross-Origin-Opener-Policy: same-origin`; `XFrameOptionsMiddleware` sets `X-Frame-Options: DENY`; each only when the answer has none. django-cors-headers patches `Vary: origin` on every answer and sends `Access-Control-Allow-Origin` only with an `Origin`; `SessionMiddleware` adds `Vary: Cookie` when the view touched the session, which includes reading the lazy `request.user` (source: django/middleware/security.py, clickjacking.py, contrib/sessions/middleware.py, corsheaders/middleware.py). This is how the port applies it.

| id | Django (config/settings.py `MIDDLEWARE`) | Port | Why |
|---|---|---|---|
| headers.01 | `SecurityMiddleware` and `XFrameOptionsMiddleware` with Django 5.2 defaults: `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `Cross-Origin-Opener-Policy: same-origin`, `X-Frame-Options: DENY`, each only when the answer has none | one `http` middleware: `headers.setdefault` for the four security headers, `patch_vary(.., "origin")`, `Access-Control-Allow-Origin: *` when the request has an `Origin`; it catches the unhandled exception and renders the 500 page itself, because Starlette runs the `Exception` handler outside every `http` middleware | The hosted re-judge of #502 (run 50185308964) showed all four missing on every one of the 401 recorded answers. |
| headers.02 | `corsheaders.middleware.CorsMiddleware` with `CORS_ORIGIN_ALLOW_ALL = True`: `Vary: origin` on every answer, `Access-Control-Allow-Origin: *` only with an `Origin` | the same layer as headers.01 | `vary: origin` was missing on every answer. The corpus sends no `Origin`, so the `*` case is ported from the source, not proven. |
| headers.03 | `list_articles` has no `auth=` and reads `request.user`: the lazy user loads the session and `SessionMiddleware` adds `Vary: Cookie` (also to a 500 from that view), not to Ninja's 422 for a bad query | the list view sets `request.state.session_accessed`; the middleware patches `Vary: Cookie` when it is set (FastAPI's 422 never reaches the view) | `vary: cookie, origin` on 14 answers of GET /api/articles, `vary: origin` on its 422. |
| headers.04 | a 405 from the view carries `Allow` with the methods of the one URL pattern the path resolved to | `allowed_methods` reads the three `APIRouter`s' own routes (paths without `/api`); `app.router.routes` wraps included routers in FastAPI 0.168 and has no `path_regex`, which sent an empty `Allow` | `allow` differed on the four 405 probes of the re-judge. |

Calibrated: Django 5.2.1, django-cors-headers as the original's lock file resolves it.
