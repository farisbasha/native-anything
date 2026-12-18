---
when: phase=port|fix, mode=api, area=global|routing|headers
level: must
check: G16
evidence: examples/api-flask-to-axum/port/src/cors.rs
---
# Response headers: flask-cors in Axum

The original sends no security or cache headers of its own (Flask 2.0 adds none). The headers a browser acts on come
from flask-cors only; the general behaviour: flask-cors defaults to `always_send=True`: a request without `Origin` still gets `Access-Control-Allow-Origin` (`*` for a wildcard, else the smallest origin of the sorted list, because `set_cors_headers` copies a `MultiDict` with `.items()`, first value only) and `Vary: Origin`; a listed `Origin` is echoed, an unlisted one gets no CORS header. On a blueprint it runs only for requests a rule of that blueprint matched. tower-http `CorsLayer` and Starlette `CORSMiddleware` send nothing without an `Origin`, so the port writes the four cases itself (source: flask-cors 6.x `flask_cors/core.py`).

| id | Flask | Axum | Why |
|---|---|---|---|
| headers.01 | `cors.init_app(blueprint, origins=CORS_ORIGIN_WHITELIST)` on the user, profile and articles blueprints (conduit/app.py; the eight origins in conduit/settings.py), flask-cors defaults | `cors::apply` in the front layer, after the router: echo a listed `Origin` (case-insensitive), nothing for an unlisted one, the smallest listed origin when there is no `Origin`; `Vary: Origin`; on an OPTIONS preflight with a listed method also `Access-Control-Allow-Methods: DELETE, GET, HEAD, OPTIONS, PATCH, POST, PUT` and the requested headers, sorted | flask-cors `always_send=True` answers clients that send no `Origin`; the hosted re-judge of #502 (run 50185308964) showed `access-control-allow-origin` and `vary` missing on 504 of 541 requests. tower-http `CorsLayer` sends nothing without an `Origin`. |
| headers.02 | blueprint `after_request` runs for every answer of a matched rule (also 401, 404, 422, 500 pages and the automatic OPTIONS and HEAD answers), not for Werkzeug's routing 404 and 405 | apply it when the path matches a rule of `RULES` and the status is not the router's 405; the automatic OPTIONS answer gets it too | An unknown path or a wrong method never reaches a blueprint, so the original sends no CORS header there. |

Calibrated: Flask 2.0.3, Werkzeug 2.0.3, flask-cors as rig/requirements.old.txt resolves it (unpinned; source read: 6.x `flask_cors/core.py`), axum 0.8.9.
