"""flask-cors as the original configures it (conduit/app.py: ``cors.init_app(blueprint, origins=CORS_ORIGIN_WHITELIST)``
on the user, profile and articles blueprints; the list is in conduit/settings.py), with the defaults it keeps:
``always_send=True``, ``vary_header=True``, no credentials, ``allow_headers="*"``, no ``expose_headers``, no ``max_age``.
Rule ``headers.01`` of packs/flask-to-fastapi; general rule ``stacks/flask`` ``keep.08``.

Starlette's ``CORSMiddleware`` is not used: it sends nothing when the request has no ``Origin``, and flask-cors does.
"""
from starlette.responses import Response

# Config.CORS_ORIGIN_WHITELIST of the original, in its order.
WHITELIST = [
    "http://0.0.0.0:4100",
    "http://localhost:4100",
    "http://0.0.0.0:8000",
    "http://localhost:8000",
    "http://0.0.0.0:4200",
    "http://localhost:4200",
    "http://0.0.0.0:4000",
    "http://localhost:4000",
]
METHODS = "DELETE, GET, HEAD, OPTIONS, PATCH, POST, PUT"


def _origin_to_send(origin: str | None) -> str | None:
    """A listed Origin (case-insensitive) is echoed, an unlisted one gets nothing; without an Origin, ``always_send``
    returns the sorted list and ``set_cors_headers`` copies it with ``MultiDict.items()``: the first (smallest) only."""
    if origin:
        return origin if any(o.lower() == origin.lower() for o in WHITELIST) else None
    return sorted(WHITELIST)[0]


def apply(response: Response, headers, preflight: bool = False) -> Response:
    """``get_cors_headers`` + ``set_cors_headers`` for one answer; ``headers`` are the request's headers, ``preflight``
    is true for the automatic OPTIONS answer."""
    allow = _origin_to_send(headers.get("origin"))
    if allow is None:
        return response
    response.headers.append("Access-Control-Allow-Origin", allow)
    method = headers.get("access-control-request-method", "").upper()
    # `acl_request_method in methods` tests a substring of the serialised list, as flask-cors does
    if preflight and method and method in METHODS:
        asked = headers.get("access-control-request-headers")
        if asked:
            names = sorted(h.strip() for h in asked.split(",") if h.strip())
            if names:
                response.headers.append("Access-Control-Allow-Headers", ", ".join(names))
        response.headers.append("Access-Control-Allow-Methods", METHODS)
    response.headers.append("Vary", "Origin")
    return response
