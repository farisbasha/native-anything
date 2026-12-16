# Routing, URLconf and Ninja routers

Django resolves a URL to the first pattern that matches, then Ninja picks the operation by method. Port both
steps. A request that Django would not route never reaches a handler.

| Source | Target | Why |
|---|---|---|
| `api = NinjaAPI()`, `api.add_router("/api", router)`, `path("", api.urls)` in `config/urls.py` | One Express app, one `app.all("/api<path>")` per distinct path, in router order | Ninja builds one URL pattern per path and dispatches by method inside it. `app.all` plus a method lookup copies that. |
| `@router.get("/articles/feed")` before `@router.get("/articles/{slug}")` | Register `/articles/:slug` after `/articles/feed` | First match wins in both frameworks. `feed` would be read as a slug otherwise. |
| `{slug}` (str converter) | `:slug` | Both match one path segment. `/api/articles/x/` with a trailing slash is not a match in either. |
| Trailing slash, `APPEND_SLASH` | `app.set("strict routing", true)` | Express ignores a trailing slash by default. Django answers its HTML 404 for `/api/tags/`. |
| Known path, other method | 405, `Content-Type: text/html`, body `Method not allowed`, `Allow` header | Ninja answers `HttpResponseNotAllowed`. `OPTIONS` and `HEAD` are 405 too, so do not let Express answer `HEAD` for a `GET` route. Use `app.all` and compare `req.method` yourself. |
| `Allow` header order | Sort the methods, and leave `allow` out of `normalise.headers` | The header is built from a Python set, so its order changes from one OLD process to the next. |
| Unknown path | HTML 404 page (`<h1>Not Found</h1>`), not JSON | Django's `page_not_found` view answers outside the Ninja handlers. The `NinjaAPI` exception handlers never see it. |
| `auth=TokenAuth()` on a route | Run the auth function before parsing the body or the query | Ninja authenticates first, so a request with no token and a bad body is 401, not 422. |
| No `auth=` on a route | The route never reads `Authorization`; `request.user` is anonymous | `GET /api/articles` ignores a valid token: `favorited` and `following` stay false. Port that, do not "fix" it. |
| `auth=TokenAuth(pass_even=True)` | Optional auth: any failure means anonymous | A garbage token on `GET /api/profiles/x` is 200, on `GET /api/user` it is a 500 (see `auth-jwt-ninja.md`). |
| `CorsMiddleware`, `CORS_ORIGIN_ALLOW_ALL` | Not ported here. Add the `cors` package for a real deployment | The corpus sends no `Origin` header, so the report cannot see it. Say so in `MAPPING.md`. |
| `/docs`, `/openapi.json`, `/admin/`, `/auth/*` (jwt-ninja router) | Not ported | None is part of the RealWorld API. List them as out of scope. |

## Calibrated

Measured on Django 5.2.1, django-ninja 1.4.1, 16 Dec 2026: every row above comes from a request sent to the
running OLD service, see [the example MAPPING.md](../../../examples/api-django-express/MAPPING.md).
