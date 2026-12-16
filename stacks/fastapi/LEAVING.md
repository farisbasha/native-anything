---
when: phase=plan|port|fix
evidence: packs/flask-to-fastapi/mappings/concepts.md
---
# FastAPI: leaving (the original is FastAPI)

Behaviour FastAPI gives for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep the 422 validation body
- level: must
- check: G16

A request that fails a pydantic model or a typed parameter answers 422 with `{"detail": [...]}`, one object per problem with `loc`, `msg` and `type`. Clients read `loc` to find the field.
Do: copy the list for each probe from the original's responses, field order and `loc` paths included.
Don't: answer 400, or a single message string, for these requests.

## keep.02 Keep the detail body of HTTP errors
- level: must
- check: G16

`HTTPException` answers `{"detail": <value>}`. Unknown routes are 404 `{"detail": "Not Found"}`, a wrong method is 405 `{"detail": "Method Not Allowed"}`.
Do: render `{"detail": ...}` with the original's status for every raised error.
Don't: return the target framework's HTML or `{"error": ...}` page.

## keep.03 Keep the trailing slash redirect
- level: must
- check: G16

With the default `redirect_slashes`, a path that only matches with or without a final `/` answers a 307 redirect to the other form.
Do: answer 307 with the same `Location` where the original does.
Don't: serve both forms directly, or answer 404, where the original redirects.

## keep.04 Keep the response model filtering
- level: should
- check: review

`response_model` drops fields not in the model and writes aliases (`response_model_by_alias` is on). `response_model_exclude_none` and `exclude_unset` drop keys. Port the output models, not the ORM objects.

## keep.05 Keep the status of creates
- level: should
- check: review

A route answers 200 unless the decorator sets `status_code=`. Copy the status from each decorator.

## keep.06 Keep the auth error and the token form
- level: should
- check: review

`OAuth2PasswordBearer` answers a missing token with 401 `{"detail": "Not authenticated"}` and `WWW-Authenticate: Bearer`. Its token route takes a form body, not JSON.

## keep.07 Keep dates and the generated docs routes
- level: should
- check: review

pydantic writes `datetime` as ISO 8601. `/docs`, `/redoc` and `/openapi.json` answer unless set to `None`; keep them when clients fetch them.
