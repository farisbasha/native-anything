"""The error shapes of the original.

Werkzeug HTML pages for 400/404/405/422/500 (nothing in the original handles them), flask-jwt-extended
`{"msg": ...}` bodies for token problems, and the project's own `{"errors": {"body": [...]}}` envelope.
"""
from starlette.responses import HTMLResponse, JSONResponse

_PAGES = {
    400: ("Bad Request", "The browser (or proxy) sent a request that this server could not understand."),
    404: ("Not Found", "The requested URL was not found on the server. If you entered the URL manually please check your spelling and try again."),
    405: ("Method Not Allowed", "The method is not allowed for the requested URL."),
    422: ("Unprocessable Entity", "The request was well-formed but was unable to be followed due to semantic errors."),
    500: ("Internal Server Error", "The server encountered an internal error and was unable to complete your request. Either the server is overloaded or there is an error in the application."),
}


def html_page(status: int, headers: dict | None = None) -> HTMLResponse:
    name, text = _PAGES[status]
    body = (
        '<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 3.2 Final//EN">\n'
        f"<title>{status} {name}</title>\n<h1>{name}</h1>\n<p>{text}</p>\n"
    )
    return HTMLResponse(body, status_code=status, headers=headers)


class HtmlError(Exception):
    """Raise to answer with the Werkzeug page of this status."""

    def __init__(self, status: int):
        self.status = status


class InvalidUsage(Exception):
    """The original's InvalidUsage: JSON `{"errors": {"body": [message]}}` with a status."""

    def __init__(self, message: str, status: int):
        self.message = message
        self.status = status

    @classmethod
    def user_not_found(cls):
        return cls("User not found", 404)

    @classmethod
    def user_already_registered(cls):
        return cls("User already registered", 422)

    @classmethod
    def article_not_found(cls):
        return cls("Article not found", 404)

    def response(self) -> JSONResponse:
        return JSONResponse({"errors": {"body": [self.message]}}, status_code=self.status)


class JwtError(Exception):
    """flask-jwt-extended error handlers: `{"msg": ...}` with 401, 422 or 400."""

    def __init__(self, msg: str, status: int):
        self.msg = msg
        self.status = status

    def response(self) -> JSONResponse:
        return JSONResponse({"msg": self.msg}, status_code=self.status)
