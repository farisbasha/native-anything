"""FastAPI port of gothinkster/flask-realworld-example-app (RealWorld/Conduit API).

Behaviour follows the original on purpose, including its error pages and quirks; see the pack's mappings.
"""
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.responses import Response
from starlette.routing import Match

from . import articles, cors, db, profiles, users
from .errors import HtmlError, InvalidUsage, JwtError, html_page
from .marsh import Invalid

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
db.create_all()
for module in (users, profiles, articles):
    app.include_router(module.router)
ROUTES = [r for module in (users, profiles, articles) for r in module.router.routes]  # app.routes wraps routers


def allowed_methods(request: Request) -> list[str]:
    """Methods of every route whose path matches, plus the OPTIONS Flask adds on its own."""
    found: set[str] = set()
    for route in ROUTES:
        match, _ = route.matches(request.scope)
        if match != Match.NONE:
            found |= set(getattr(route, "methods", None) or ())
    if found:
        found.add("OPTIONS")
    return sorted(found)


@app.middleware("http")
async def flask_like_routing(request: Request, call_next):
    scope = request.scope
    path = scope["path"]
    if len(path) > 1 and path.endswith("/"):  # url_map.strict_slashes = False
        scope["path"] = path.rstrip("/") if not path.endswith("//") else path
    methods = allowed_methods(request)
    if request.method == "OPTIONS" and methods:
        answer = Response(b"", status_code=200, headers={"Allow": ", ".join(methods)}, media_type="text/html")
        return cors.apply(answer, request.headers, preflight=True)
    try:
        response = await call_next(request)
    except Exception:  # the 500 page, here so that it gets the blueprint's CORS headers like the original's
        response = html_page(500)
    # Werkzeug's routing 404/405 never reach a blueprint, so flask-cors' after_request does not run for them;
    # every answer of a matched rule (also 401/404/422/500 pages) gets its headers. Rule headers.02.
    if methods and response.status_code != 405:
        cors.apply(response, request.headers)
    return response


@app.exception_handler(HtmlError)
async def _html_error(request: Request, exc: HtmlError):
    return html_page(exc.status)


@app.exception_handler(InvalidUsage)
async def _invalid_usage(request: Request, exc: InvalidUsage):
    return exc.response()


@app.exception_handler(JwtError)
async def _jwt_error(request: Request, exc: JwtError):
    return exc.response()


@app.exception_handler(StarletteHTTPException)
async def _http_error(request: Request, exc: StarletteHTTPException):
    if exc.status_code == 405:
        return html_page(405, {"Allow": ", ".join(allowed_methods(request))})
    return html_page(exc.status_code if exc.status_code in (400, 404, 422) else 500)


@app.exception_handler(Invalid)
async def _invalid(request: Request, exc: Invalid):
    return html_page(422)


@app.exception_handler(RequestValidationError)
async def _validation_error(request: Request, exc: RequestValidationError):
    return html_page(422)


@app.exception_handler(Exception)
async def _unhandled(request: Request, exc: Exception):
    return html_page(500)
