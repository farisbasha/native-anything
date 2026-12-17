# Example: Baby Buddy, Django REST framework to FastAPI with SQLAlchemy and Alembic

Status: experimental. The proof of this port has not run on a hosted runner yet; the numbers come with that run.

A FastAPI port of the REST API of [Baby Buddy](https://github.com/babybuddy/babybuddy) (BSD-2-Clause, commit
`6381dce`), the second application of the [`django-to-fastapi`](../../packs/django-to-fastapi) pack. The original is
Django 5.2 with Django REST framework 3.18, django-filter and django-taggit; the port is FastAPI with SQLAlchemy 2.1
(typed models, psycopg 3) and Alembic, on the original's own database schema. Pre-registration, port log and planted
defects: [packs/django-to-fastapi/proof/babybuddy](../../packs/django-to-fastapi/proof/babybuddy).

## Reproduce

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-django-to-fastapi-babybuddy out
```
