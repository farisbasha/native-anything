---
when: phase=discover
evidence: test/fixtures/detect/fastapi
---
# FastAPI: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per FastAPI service, from `rwa detect --json`.

## run.01 Take run from the Procfile, the Dockerfile or the uvicorn call
- level: must
- check: G2

Use the `web:` line of a Procfile, else the `CMD` of the Dockerfile, else `uvicorn.run(` or the README. uvicorn and `fastapi run` listen on 8000 without `--port`.
Do: `"run": {"command": "uvicorn app.main:app --host 0.0.0.0 --port 8080 --no-access-log", "evidence": {"file": "examples/api-flask-to-fastapi/rig/Dockerfile.new", "quote": "\"--port\",\"8080\""}}`, `ports: [8080]`.
Don't: keep `--reload` or `fastapi dev`; the reloader restarts the process during a proof.

## routes.01 List every route with its router prefixes
- level: must
- check: G1

Find `@<app>.get(`, `.post(`, `.put(`, `.patch(`, `.delete(` and `.api_route(`. Join three parts: the `prefix` of `include_router(router, prefix=...)`, the `prefix` of `APIRouter(prefix=...)`, then the decorator path. Paths are already `{param}`; drop a `:path` suffix.
Do: quote `@api.get('/items')` (test/fixtures/detect/fastapi/app/main.py) as `GET /items`; a router included with `prefix="/api"` and built with `APIRouter(prefix="/items")` gives `/api/items/...`.
Don't: list a router-local path, or `/docs` and `/openapi.json` as surface.

## routes.02 Give every path parameter a sample from the seed
- level: must
- check: G1

Use an id or slug the seed creates. A parameter without one fails `param-no-sample`.
Do: `{"name": "slug", "in": "path", "sample": "{{articleSlug}}"}` with `articleSlug` in `vars`.
Don't: leave `sample` empty or invent a value the seed does not create.

## auth.01 Follow the dependency that reads the credential
- level: must
- check: G1

Search `OAuth2PasswordBearer`, `HTTPBearer`, `APIKeyHeader`, `Depends(get_current_user)`. A route is `auth: true` when that dependency is in its signature, its router's `dependencies=` or the app's. `OAuth2PasswordBearer(tokenUrl=...)` names the login route; its body is a form with `username` and `password`, not JSON.
Do: quote `from fastapi.security import OAuth2PasswordBearer` (test/fixtures/detect/fastapi/app/main.py), set `kind: "jwt-bearer"`, `header: "Authorization"`.
Don't: give the login a JSON body when it takes `OAuth2PasswordRequestForm`.

## seed.01 Take reset and seed from Alembic and the project's scripts
- level: must
- check: G2

Alembic gives `alembic upgrade head` as `migrate` (`alembic.ini`, `migrations/` or `alembic/`). `metadata.create_all(` at start is a migrate step. Seeds are scripts: search `seed`, `fixtures`, `initial_data`. No reset: a blocking unknown.
Do: `{"question": "No seed script: may we load the data the proof creates through the API?", "blocks": "scaffold"}`.
Don't: invent `python seed.py`.

## traps.01 Record the defaults clients depend on
- level: should
- check: review

Note `redirect_slashes`, `exception_handler`s, `response_model` and alias settings, `status_code=` on creates. LEAVING.md uses them.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
