---
when: phase=port|fix, mode=api, area=routing|errors
level: should
check: review
evidence: examples/api-django-to-fastapi/port/app/main.py
---
# Django Ninja routing and error pages to FastAPI

Ninja builds one URL pattern per path and picks the operation by method inside it. Starlette routes by path and
method together, so the two disagree in a few places. Rows were measured on the running original.

| id | Django Ninja | FastAPI | Why |
|---|---|---|---|
| routing.01 | `NinjaAPI()`, `add_router("/api", router)` | `APIRouter()` per app, `include_router(r, prefix="/api")` | One router per Django app keeps `apps/<name>/api.py` and `routes/<name>.py` side by side. |
| routing.02 | `/articles/feed` declared before `/articles/{slug}` | the same order, plus a shadow route for `PUT` and `DELETE` on `/articles/feed` that answers 405 | Django takes the first path that matches and then looks at the method. Starlette goes on to `/articles/{slug}` and would delete the article called `feed`. |
| routing.03 | `APPEND_SLASH` does not apply to the API | `FastAPI(redirect_slashes=False)` | `/api/tags/` is Django's HTML 404. FastAPI answers a 307 redirect by default. |
| routing.04 | Known path, other method: 405, body `Method not allowed`, `Allow` header | an `HTTPException` handler for 405 that builds the `Allow` header from every route matching the path | Starlette puts only the methods of the first partial match in `Allow`. The header is not compared (Python builds it from a set). |
| routing.05 | `HEAD` and `OPTIONS` on a `GET` path: 405 | nothing to do with `APIRoute`: it does not add `HEAD` | `Route` of plain Starlette adds `HEAD` to `GET`; FastAPI's `APIRoute` does not. |
| routing.06 | Unknown path: Django's HTML page `<h1>Not Found</h1>`, not JSON | an `HTTPException` handler for 404 that sends the same HTML | The Ninja handlers never see it. Copy the page byte for byte. |
| routing.07 | Unhandled exception: Django's HTML `Server Error (500)` page | `@app.exception_handler(Exception)` that logs and sends the same page | FastAPI's default is a plain-text `Internal Server Error`. |
| routing.08 | `ResourceNotFound`, `AuthorizationError`, `HttpError(401)` handlers in `config/urls.py` | one `Reply` exception carrying status and body, one handler | Keeps `raise not_found("article")` as short as `get_or_404`. The 403 names the resource after the URL, not the call site. |
| routing.09 | `return 409, None` where 409 is declared; `return 409, {...}` where it is not (an unhandled error in Ninja) | `json_response(None, 409)` in the first case, `raise server_error()` in the second | `POST /articles/x/favorite` twice is an HTML 500 in the original. |
| routing.10 | `HttpResponse(status=204)` | `Response(b"", 204, media_type="text/html; charset=utf-8")` | Django's default content type for an empty response. |
| routing.11 | Swagger at `/docs`, `/openapi.json` | `FastAPI(docs_url=None, redoc_url=None, openapi_url=None)` | Not part of the contract, and FastAPI's own pages would answer where Django answers its HTML 404. |
| routing.12 | `uvicorn` access log | `--no-access-log` | Keeps the log of the side for reading findings. |

Calibrated: Django 5.2.1, django-ninja 1.4.1 against FastAPI 0.168, Starlette 1.10, uvicorn 0.58.
