---
when: phase=port|fix, mode=api, area=global|routing|requests|validation|auth|data
level: should
check: review
evidence: examples/api-flask-to-fastapi/port
---
# Flask to FastAPI: concepts

How the constructs of this Flask stack map to FastAPI, with the pitfall the parity run showed. All rows were exercised by
the RealWorld port in `examples/api-flask-to-fastapi/port`.

## Server and routing

| id | Flask | FastAPI | Why |
|---|---|---|---|
| routing.01 | `app.url_map.strict_slashes = False` | a middleware that strips one trailing slash from `scope["path"]` | FastAPI answers `/x/` with a 307 redirect; the original serves it directly. |
| routing.02 | Werkzeug 404 and 405 pages | `exception_handler(StarletteHTTPException)` returning the HTML page of the original | The default is `{"detail": "Not Found"}` as JSON. |
| routing.03 | `Allow` on 405 and automatic `OPTIONS` | a middleware answering `OPTIONS` with `Allow` computed from the routes that match the path | FastAPI has no automatic `OPTIONS`. Read the routes of your routers, not `app.routes`: recent FastAPI wraps an included router in an object without `methods`. |
| routing.04 | `GET` routes also answer `HEAD` | `api_route(path, methods=["GET", "HEAD"])` | FastAPI's `get` does not add `HEAD`. |
| routing.05 | docs routes: none | `FastAPI(docs_url=None, redoc_url=None, openapi_url=None)` | Otherwise `/docs` answers where the original answers 404. |
| routing.06 | `flask.jsonify` (sorted keys, trailing newline) | `JSONResponse(model.model_dump())` | The comparator parses JSON, so key order does not matter, but the content type must be `application/json`. |
| routing.07 | view returns `'', 200` | `Response(b"", 200, media_type="text/html")` | Flask answers an empty `text/html` body. |
| routing.08 | `<username>` converters | `{username}` path parameters as `str` | Same matching; no int coercion happens in either. |

## Request loading (webargs 5 + marshmallow 2)

| id | Flask stack | FastAPI | Why |
|---|---|---|---|
| requests.01 | `@use_kwargs(schema)` | read the raw body in a dependency and load it by hand (`app/marsh.py`) | A pydantic request model would answer 422 JSON for problems the original answers with a 500 page or a different 422. |
| requests.02 | body read only for JSON content types | ignore the body for any other `Content-Type` | The original then fails in `pre_load` with a 500 for every non-JSON body. |
| requests.03 | `pre_load` hook `data = data['user']` | an `envelope()` helper that raises the 500 page for anything that is not an object holding the key | Plain indexing in the original: `{}`, `null`, a missing key and a list are unhandled exceptions. |
| requests.04 | `strict = True` and a field of the wrong type, or `null` | raise a 422 page | marshmallow 2 raises `ValidationError`; webargs turns it into a bare 422. |
| requests.05 | `fields.Email()`, `fields.Url()`, `fields.DateTime()` | port the validators (regexes) of marshmallow 2.21 | pydantic's `EmailStr`/`HttpUrl` accept and reject different strings. |
| requests.06 | query `limit`/`offset` as `Int` | parse with `int()`, 422 page on failure | `limit=abc` is a 422 in the original, `limit=-1` is passed to SQL. |

## Auth (flask-jwt-extended 3)

| id | Flask stack | FastAPI | Why |
|---|---|---|---|
| auth.01 | `@jwt_required` | a dependency raising `JwtError` mapped to `{"msg": ...}` | 401 `Missing Authorization Header`; 422 for a bad scheme or a bad token; 401 for an expired one. |
| auth.02 | `@jwt_optional` | a dependency that tolerates a missing or malformed header | A decodable token that fails the check still errors. |
| auth.03 | header type `Token` | split on whitespace, `Token <jwt>` only | `Bearer x` is a 422, not a 401. |
| auth.04 | `create_access_token(identity=user)` | `PyJWT` HS256 with `identity`, `jti`, `type`, `fresh`, `user_claims` claims | The claims decide which errors a hand-made token gets. |
| auth.05 | `Flask-Bcrypt` | `bcrypt` with 13 rounds | The DB comparison is `bcrypt-cost`, so the hash may differ but the cost must match. |

## Data layer

| id | Flask-SQLAlchemy 2.5 / SQLAlchemy 1.3 | SQLAlchemy 2 Core | Why |
|---|---|---|---|
| data.01 | declarative models | `Table` objects with the same names and column types | The logical mapping reads the same SQL on both sides. |
| data.02 | `db.session.commit()` per request, rollback on error | one `Connection` per request (`get_conn`), explicit `commit()` | Writes made before an unhandled exception stay committed in the original at the points where it committed; keep the same commit points. |
| data.03 | `IntegrityError` caught in one place only | catch exactly there; elsewhere return the 500 page | Registering a duplicate is a 422 JSON; renaming to a taken username is a 500. |

Evidence: [the proof report](../../../examples/api-flask-to-fastapi/results/parity-report.v0.json) and the port in
[examples/api-flask-to-fastapi/port](../../../examples/api-flask-to-fastapi/port). Versions: Flask 2.0, marshmallow 2.21,
webargs 5.5, flask-jwt-extended 3.25, FastAPI current at run time, SQLAlchemy 2, Python 3.12 (**calibrated**: the rows
describe these versions).
