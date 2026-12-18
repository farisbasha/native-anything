---
when: phase=port|fix, mode=api, area=global|routing|headers
level: must
check: G16
evidence: examples/api-flask-to-fastapi/port/app/cors.py
---
# Response headers: flask-cors in FastAPI

The original sends no security or cache headers of its own (Flask 2.0 adds none). The headers a browser acts on come
from flask-cors only; the general behaviour: flask-cors defaults to `always_send=True`: a request without `Origin` still gets `Access-Control-Allow-Origin` (`*` for a wildcard, else the smallest origin of the sorted list, because `set_cors_headers` copies a `MultiDict` with `.items()`, first value only) and `Vary: Origin`; a listed `Origin` is echoed, an unlisted one gets no CORS header. On a blueprint it runs only for requests a rule of that blueprint matched. tower-http `CorsLayer` and Starlette `CORSMiddleware` send nothing without an `Origin`, so the port writes the four cases itself (source: flask-cors 6.x `flask_cors/core.py`).

| id | Flask | FastAPI | Why |
|---|---|---|---|
| headers.01 | `cors.init_app(blueprint, origins=CORS_ORIGIN_WHITELIST)` on the user, profile and articles blueprints (conduit/app.py; eight origins in conduit/settings.py), flask-cors defaults | `cors.apply` in the `http` middleware, after `call_next`: echo a listed `Origin` (case-insensitive), nothing for an unlisted one, the smallest listed origin when there is no `Origin`; `Vary: Origin`; on a preflight with a listed method also `Access-Control-Allow-Methods` and the requested headers, sorted | flask-cors `always_send=True` answers clients that send no `Origin`; the hosted re-judge of #502 (run 50185308964) showed `access-control-allow-origin` and `vary` missing on 504 of 541 requests. Starlette `CORSMiddleware` sends nothing without an `Origin`. |
| headers.02 | blueprint `after_request` runs for every answer of a matched rule (also 401, 404, 422 and 500 pages and the automatic OPTIONS answer), not for Werkzeug's routing 404 and 405 | apply it when a route's path matches and the status is not 405; catch an unhandled exception in the same middleware and answer the 500 page there, because Starlette's `Exception` handler runs outside every `http` middleware | An unknown path or a wrong method never reaches a blueprint. A 500 page from `ServerErrorMiddleware` would skip the middleware and lose the headers. |

Calibrated: Flask 2.0.3, Werkzeug 2.0.3, flask-cors as rig/requirements.old.txt resolves it (unpinned; source read: 6.x `flask_cors/core.py`), FastAPI 0.115+, Starlette 0.4x.
