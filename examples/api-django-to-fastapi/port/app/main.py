"""FastAPI port of the Django Ninja RealWorld backend. Django: `config/urls.py` (NinjaAPI, handlers, routers)."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import Response
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import db
from .errors import NOT_FOUND_PAGE, Reply, html_response, render, server_error
from .ninja_compat import envelope
from .routes import articles, comments, users

log = logging.getLogger("uvicorn.error")


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.open_pool()
    yield


# no Swagger or OpenAPI endpoints (Django Ninja serves its own, not part of the contract), no trailing-slash redirects
app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None, redirect_slashes=False)
app.include_router(users.router, prefix="/api")
app.include_router(articles.router, prefix="/api")
app.include_router(comments.router, prefix="/api")


@app.exception_handler(Reply)
async def reply_handler(request: Request, exc: Reply) -> Response:
    return render(exc, request)


@app.exception_handler(RequestValidationError)
async def validation_handler(request: Request, exc: RequestValidationError) -> Response:
    return render(envelope(exc.errors()), request)


ROUTERS = (users.router, articles.router, comments.router)


def allowed_methods(request: Request) -> list[str]:
    """Django answers one pattern per path: the methods of every route that matches the path. Read from the routers
    themselves (paths without the `/api` prefix): `app.router.routes` wraps included routers in FastAPI 0.168 and has
    no `path_regex`, which left `Allow` empty on every 405."""
    path = request.url.path
    if not path.startswith("/api/"):
        return []
    methods: set[str] = set()
    for router in ROUTERS:
        for route in router.routes:
            regex = getattr(route, "path_regex", None)
            if regex is not None and regex.match(path[len("/api"):]):
                methods |= set(getattr(route, "methods", None) or ())
    return sorted(methods)


def patch_vary(response: Response, name: str) -> None:
    """`django.utils.cache.patch_vary_headers`: add a name to `Vary` unless it is there (case-insensitive)."""
    names = [v.strip() for v in response.headers.get("vary", "").split(",") if v.strip()]
    if "*" in names or name.lower() in (n.lower() for n in names):
        return
    response.headers["Vary"] = ", ".join([*names, name])


@app.middleware("http")
async def django_middleware(request: Request, call_next) -> Response:
    """The response half of the original's `MIDDLEWARE` (config/settings.py), on every answer, 404/405/500 pages
    included. Rules headers.01 to headers.03 of packs/django-to-fastapi.

    - `SessionMiddleware`: `Vary: Cookie` when the view loaded the session (`request.state.session_accessed`).
    - `XFrameOptionsMiddleware`: `X-Frame-Options: DENY`; `SecurityMiddleware`: `X-Content-Type-Options: nosniff`,
      `Referrer-Policy: same-origin`, `Cross-Origin-Opener-Policy: same-origin` (Django 5.2 defaults), each only when
      the answer does not have it (`setdefault`).
    - `CorsMiddleware` (django-cors-headers, `CORS_ORIGIN_ALLOW_ALL = True`): `Vary: origin` always,
      `Access-Control-Allow-Origin: *` when the request has an `Origin`. Starlette's `CORSMiddleware` sends neither
      `Vary` for `*` nor anything without an `Origin`.
    """
    try:
        response = await call_next(request)
    except Exception as exc:  # Starlette's Exception handler runs outside this middleware; Django's 500 page is inside
        log.error("unhandled %s: %s", type(exc).__name__, exc)
        response = render(server_error(), request)
    patch_vary(response, "origin")
    if "origin" in request.headers:
        response.headers.setdefault("Access-Control-Allow-Origin", "*")
    if getattr(request.state, "session_accessed", False):
        patch_vary(response, "Cookie")
    for name, value in (
        ("X-Frame-Options", "DENY"),
        ("X-Content-Type-Options", "nosniff"),
        ("Referrer-Policy", "same-origin"),
        ("Cross-Origin-Opener-Policy", "same-origin"),
    ):
        response.headers.setdefault(name, value)
    return response


@app.exception_handler(StarletteHTTPException)
async def http_handler(request: Request, exc: StarletteHTTPException) -> Response:
    if exc.status_code == 404:
        return html_response(NOT_FOUND_PAGE, 404)
    if exc.status_code == 405:
        return html_response("Method not allowed", 405, {"Allow": ", ".join(allowed_methods(request))})
    return render(server_error(), request)


@app.exception_handler(Exception)
async def unhandled_handler(request: Request, exc: Exception) -> Response:
    # an unhandled exception: Django logs it and answers its HTML 500 page
    log.error("unhandled %s: %s", type(exc).__name__, exc)
    return render(server_error(), request)
