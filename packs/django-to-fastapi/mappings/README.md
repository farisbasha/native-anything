# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, the sample port, or an upstream doc. Two samples:
[c4ffein/realworld-django-ninja](https://github.com/c4ffein/realworld-django-ninja) (MIT, Django Ninja) ported to FastAPI
and psycopg in [examples/api-django-to-fastapi](../../../examples/api-django-to-fastapi), and
[Baby Buddy](https://github.com/babybuddy/babybuddy) (BSD-2-Clause, Django REST framework) ported to FastAPI, SQLAlchemy
and Alembic in [examples/api-django-to-fastapi-babybuddy](../../../examples/api-django-to-fastapi-babybuddy), with its
[port log](../proof/babybuddy/PORT-LOG.md).

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | URL resolution, 404 and 405 pages, error handlers, 204, docs endpoints | [main.py](../../../examples/api-django-to-fastapi/port/app/main.py), [FastAPI handling errors](https://fastapi.tiangolo.com/tutorial/handling-errors/) |
| [validation.md](validation.md) | Ninja schemas on pydantic, body and query parsing, the error envelope | [ninja_compat.py](../../../examples/api-django-to-fastapi/port/app/ninja_compat.py), [schemas.py](../../../examples/api-django-to-fastapi/port/app/schemas.py), [Ninja input docs](https://django-ninja.dev/guides/input/body/) |
| [auth.md](auth.md) | jwt-ninja tokens and sessions, `TokenAuth`, PBKDF2 hashes | [security.py](../../../examples/api-django-to-fastapi/port/app/security.py), [tests](../../../examples/api-django-to-fastapi/port/tests/test_port.py), [Django hashers](https://docs.djangoproject.com/en/5.2/topics/auth/passwords/) |
| [data.md](data.md) | Models, relations, timestamps, soft delete, integrity errors, transactions | [db.py](../../../examples/api-django-to-fastapi/port/app/db.py), [articles.py](../../../examples/api-django-to-fastapi/port/app/routes/articles.py), [Django models](https://docs.djangoproject.com/en/5.2/topics/db/models/) |
| [behaviour-to-keep.md](behaviour-to-keep.md) | Quirks of the original that the port reproduces | [MAPPING.md](../../../examples/api-django-to-fastapi/MAPPING.md) |
| [drf.md](drf.md) | DRF views: authentication order, model permissions, `Allow`, `get_object`, `clean()` errors, 204, parsers, a missing slash | [main.py](../../../examples/api-django-to-fastapi-babybuddy/port/app/main.py), [PORT-LOG entries 8 to 11, 16, 18](../proof/babybuddy/PORT-LOG.md), [DRF views.py](https://github.com/encode/django-rest-framework/blob/master/rest_framework/views.py) |
| [lists.md](lists.md) | `LimitOffsetPagination`, `OrderingFilter`, django-filter, ordering by a relation | [drf.py](../../../examples/api-django-to-fastapi-babybuddy/port/app/drf.py), [main.py](../../../examples/api-django-to-fastapi-babybuddy/port/app/main.py), [PORT-LOG entries 3, 12, 13](../proof/babybuddy/PORT-LOG.md), [DRF pagination](https://www.django-rest-framework.org/api-guide/pagination/#limitoffsetpagination) |
| [orm.md](orm.md) | The schema with sqlacodegen and Alembic, data migrations, management commands, cascades, transactions | [0001_schema.py](../../../examples/api-django-to-fastapi-babybuddy/port/migrations/versions/0001_schema.py), [0002_data.py](../../../examples/api-django-to-fastapi-babybuddy/port/migrations/versions/0002_data.py), [PORT-LOG entries 5 to 7, 17](../proof/babybuddy/PORT-LOG.md), [Alembic autogenerate](https://alembic.sqlalchemy.org/en/latest/autogenerate.html) |
| [sessions.md](sessions.md) | Django sessions, CSRF, sign-in and sign-out, PBKDF2 | [auth.py](../../../examples/api-django-to-fastapi-babybuddy/port/app/auth.py), [compat.py](../../../examples/api-django-to-fastapi-babybuddy/port/app/compat.py), [Django CSRF](https://docs.djangoproject.com/en/5.2/ref/csrf/) |
| [drf-fields.md](drf-fields.md) | `ModelSerializer` fields and messages, unique validators, date parsing, taggit order | [drf.py](../../../examples/api-django-to-fastapi-babybuddy/port/app/drf.py), [resources.py](../../../examples/api-django-to-fastapi-babybuddy/port/app/resources.py), [PORT-LOG entries 11, 15](../proof/babybuddy/PORT-LOG.md), [DRF fields](https://www.django-rest-framework.org/api-guide/fields/) |
| [headers.md](headers.md) | the headers Django's middleware adds: security headers, CORS `Vary`, session `Vary: Cookie` | [port](../../../examples/api-django-to-fastapi/port/app/main.py), hosted re-judge run 50185308964 (#502) |
