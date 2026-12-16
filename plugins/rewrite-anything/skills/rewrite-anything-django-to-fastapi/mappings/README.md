# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, the sample port, or an upstream doc. The sample is
[c4ffein/realworld-django-ninja](https://github.com/c4ffein/realworld-django-ninja) (MIT) ported to FastAPI in
[examples/api-django-to-fastapi](../../../examples/api-django-to-fastapi).

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | URL resolution, 404 and 405 pages, error handlers, 204, docs endpoints | [main.py](../../../examples/api-django-to-fastapi/port/app/main.py), [FastAPI handling errors](https://fastapi.tiangolo.com/tutorial/handling-errors/) |
| [validation.md](validation.md) | Ninja schemas on pydantic, body and query parsing, the error envelope | [ninja_compat.py](../../../examples/api-django-to-fastapi/port/app/ninja_compat.py), [schemas.py](../../../examples/api-django-to-fastapi/port/app/schemas.py), [Ninja input docs](https://django-ninja.dev/guides/input/body/) |
| [auth.md](auth.md) | jwt-ninja tokens and sessions, `TokenAuth`, PBKDF2 hashes | [security.py](../../../examples/api-django-to-fastapi/port/app/security.py), [tests](../../../examples/api-django-to-fastapi/port/tests/test_port.py), [Django hashers](https://docs.djangoproject.com/en/5.2/topics/auth/passwords/) |
| [data.md](data.md) | Models, relations, timestamps, soft delete, integrity errors, transactions | [db.py](../../../examples/api-django-to-fastapi/port/app/db.py), [articles.py](../../../examples/api-django-to-fastapi/port/app/routes/articles.py), [Django models](https://docs.djangoproject.com/en/5.2/topics/db/models/) |
| [behaviour-to-keep.md](behaviour-to-keep.md) | Quirks of the original that the port reproduces | [MAPPING.md](../../../examples/api-django-to-fastapi/MAPPING.md) |
