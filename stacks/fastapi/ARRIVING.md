---
when: phase=scaffold|port|fix
evidence: examples/api-flask-to-fastapi/port
---
# FastAPI: arriving (the port is FastAPI)

## setup.01 Start with uvicorn on a PORT variable
- level: must
- check: G8

Run uvicorn without the reloader, bound to the port the config names.
Do: `uvicorn app.main:app --host 0.0.0.0 --port $PORT --no-access-log`.
Don't: use `--reload` or `fastapi dev`, or hard-code the original's port; both sides run at once.

## setup.02 Reset with the original's data
- level: must
- check: G9

The `reset` command drops the port's database, runs `alembic upgrade head` (or `metadata.create_all`) and loads the same seed as the original, with the same ids and slugs.
Do: a seed script that inserts the original's seed rows, called by `reset` after the schema step.
Don't: seed through the API; ids and timestamps drift.

## setup.03 Replace the default error bodies
- level: must
- check: G16

Register `exception_handler`s for `StarletteHTTPException`, `RequestValidationError` and `Exception` that return the original's status, content type and body.
Do: copy the handlers in examples/api-flask-to-fastapi/port/app/main.py and fill in the original's shapes.
Don't: let `{"detail": ...}` or a 422 list reach a client of an original that answers otherwise.

## setup.04 Validate input the way the original does
- level: should
- check: review

A pydantic body model answers 422 for problems the original may answer with 400 or 500. Read the raw body in a dependency when they differ (packs/flask-to-fastapi/mappings/concepts.md, request loading).

## routes.01 Keep the original's paths without redirects
- level: must
- check: G16

Mount `APIRouter(prefix=...)` at the original's full paths. Turn off the 307 slash redirect unless the original redirects too.
Do: `FastAPI(redirect_slashes=False, docs_url=None, redoc_url=None, openapi_url=None)`, or the slash middleware in `port/app/main.py`.
Don't: leave `/docs` answering 200 where the original answers 404.

## routes.02 Add HEAD and OPTIONS when the original answers them
- level: should
- check: review

`@router.get` adds no `HEAD` and FastAPI has no automatic `OPTIONS`. Use `api_route(path, methods=["GET", "HEAD"])` and a middleware, as the flask-to-fastapi port does.

## routes.03 Set the status of every create
- level: should
- check: review

Add `status_code=201` only on routes where the original answers 201.
