"""What a handler answers. Django: the four exception handlers of `config/urls.py` (Ninja envelope) and, for everything
they do not catch, Django's own HTML pages."""

import json
from typing import Any

from fastapi import Request, Response

# Django `page_not_found` (DEBUG off, no 404.html) and `server_error` (DEBUG off, no 500.html)
NOT_FOUND_PAGE = (
    '\n<!doctype html>\n<html lang="en">\n<head>\n  <title>Not Found</title>\n</head>\n<body>\n'
    "  <h1>Not Found</h1><p>The requested resource was not found on this server.</p>\n</body>\n</html>\n"
)
SERVER_ERROR_PAGE = (
    '\n<!doctype html>\n<html lang="en">\n<head>\n  <title>Server Error (500)</title>\n</head>\n<body>\n'
    "  <h1>Server Error (500)</h1><p></p>\n</body>\n</html>\n"
)
HTML = "text/html; charset=utf-8"


class Reply(Exception):
    """A response raised from anywhere in a handler: JSON (the Ninja envelope) or an HTML page."""

    def __init__(
        self,
        status: int,
        body: Any = None,
        html: bool = False,
        headers: dict[str, str] | None = None,
        forbidden_from_path: bool = False,
    ) -> None:
        self.status = status
        self.body = body
        self.html = html
        self.headers = headers or {}
        # a 403 names the resource after the URL, not after the call site (see `resource_from_path`)
        self.forbidden_from_path = forbidden_from_path


def json_response(body: Any, status: int = 200, headers: dict[str, str] | None = None) -> Response:
    """Ninja renders with `json.dumps` and `application/json; charset=utf-8`."""
    return Response(json.dumps(body), status_code=status, media_type="application/json; charset=utf-8", headers=headers)


def html_response(body: str, status: int, headers: dict[str, str] | None = None) -> Response:
    return Response(body, status_code=status, media_type=HTML, headers=headers)


def no_content() -> Response:
    """`HttpResponse(status=204)`: empty, `text/html; charset=utf-8`."""
    return Response(b"", status_code=204, media_type=HTML)


def errors(status: int, errs: dict[str, list[str]]) -> Reply:
    return Reply(status, {"errors": errs})


def not_found(resource: str) -> Reply:
    """`ResourceNotFound(resource)` -> 404"""
    return errors(404, {resource: ["not found"]})


def forbidden() -> Reply:
    """`AuthorizationError` -> 403"""
    return Reply(403, None, forbidden_from_path=True)


def unauthorized() -> Reply:
    """`HttpError(401)` -> `{"errors": {"token": ["is missing"]}}`"""
    return errors(401, {"token": ["is missing"]})


def server_error() -> Reply:
    return Reply(500, SERVER_ERROR_PAGE, html=True)


def resource_from_path(path: str) -> str:
    """`_resource_from_path` in `config/urls.py`"""
    if "/comments/" in path:
        return "comment"
    if "/profiles/" in path:
        return "profile"
    if "/articles/" in path:
        return "article"
    return "resource"


def render(reply: Reply, request: Request) -> Response:
    if reply.forbidden_from_path:
        return json_response({"errors": {resource_from_path(request.url.path): ["forbidden"]}}, 403)
    if reply.html:
        return html_response(reply.body, reply.status, reply.headers)
    return json_response(reply.body, reply.status, reply.headers)
