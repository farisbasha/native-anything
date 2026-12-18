# Mappings and their evidence

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | Django URL resolution, 404 and 405 pages, `Allow`, error handlers, 500 page, 204 | [port](../../../examples/api-django-to-axum/port/src/main.rs), [PORT-LOG](../proof/PORT-LOG.md) entries 2 and 3 |
| [ninja.md](ninja.md) | the request body, `DjangoGetter`, pydantic messages, email validation, validator order | [port](../../../examples/api-django-to-axum/port/src/ninja.rs), [PORT-LOG](../proof/PORT-LOG.md) entries 1 and 4 |
| [data.md](data.md) | Django's schema, followers direction, slugs, tags, slices, soft delete, collector deletes, integrity errors | [port](../../../examples/api-django-to-axum/port/src/db.rs), [FastAPI port's MAPPING](../../../examples/api-django-to-fastapi/MAPPING.md) |
| [auth.md](auth.md) | PBKDF2, jwt-ninja sessions and tokens, TokenAuth | [port](../../../examples/api-django-to-axum/port/src/auth.rs) |
| [effects.md](effects.md) | mail and webhook calls | [port](../../../examples/api-django-to-axum/port/src/effects.rs), [side-effect patch](../../../examples/api-django-to-axum/django-patches) |
| [build.md](build.md) | crates, Dockerfile, environment | [Dockerfile](../../../examples/api-django-to-axum/rig/Dockerfile.new) |
| [headers.md](headers.md) | the headers Django's middleware adds: security headers, CORS `Vary`, session `Vary: Cookie` | [port](../../../examples/api-django-to-axum/port/src/main.rs), hosted re-judge run 50185308964 (#502) |
