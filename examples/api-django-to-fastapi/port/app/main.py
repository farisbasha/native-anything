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


def allowed_methods(request: Request) -> list[str]:
    """Django answers one pattern per path: the methods of every route that matches the path."""
    methods: set[str] = set()
    for route in request.app.router.routes:
        regex = getattr(route, "path_regex", None)
        if regex is not None and regex.match(request.url.path):
            methods |= set(getattr(route, "methods", None) or ())
    return sorted(methods)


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
