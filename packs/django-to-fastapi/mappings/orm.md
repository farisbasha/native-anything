---
when: phase=scaffold|port|fix, mode=api, area=data
level: should
check: review
evidence: examples/api-django-to-fastapi-babybuddy/port/migrations/versions/0001_schema.py
---
# Django ORM and migrations to SQLAlchemy 2 and Alembic

The port takes over the original's database: same tables, names and rows, so it can serve a database the original
made. SQLAlchemy over SQLModel because every index and constraint name can be stated. Sample: Baby Buddy (`examples/api-django-to-fastapi-babybuddy`),
port log entries 5 to 7 and 17.

| id | Django | SQLAlchemy, Alembic | Why |
|---|---|---|---|
| orm.01 | models and migrations | migrate an empty database with the original, run `sqlacodegen` on it, keep the generated names: `<table>_pkey`, hashed index and FK names, `varchar_pattern_ops` indexes, `DEFERRABLE INITIALLY DEFERRED` foreign keys, identity columns | Hand-written models drift; the schema check compares names. |
| orm.02 | `manage.py migrate` | `alembic revision --autogenerate` from those models against an empty database is migration 0001; compare the catalogues (columns, indexes, constraints, sequences) of both databases before the first run | Baby Buddy: 465 catalogue rows, all equal. |
| orm.03 | data migrations and `post_migrate` (content types, permissions, groups, settings rows) | a data migration with the original's ids, then `setval` past them | Generic relations (`content_type_id`) and group permissions point at those ids. |
| orm.04 | management commands a deployment runs (`createuser`) | a CLI of the port with the same options and result | Operators keep their scripts. |
| orm.05 | the delete collector, `on_delete=CASCADE` | delete the dependent rows explicitly, then the row; run the `post_delete` side effects for each row Django would delete | Without it a delete is an `IntegrityError`, or side effects go missing. |
| orm.06 | `IntegrityError` reaching the view | roll back and answer the original's 500 page | Baby Buddy answers a duplicate child's name with its HTML 500, not a 400. |
| orm.07 | autocommit per query | one session per request, committed at the end, rolled back on an error answer | No answer of the corpus depends on a half-written request. |
| orm.08 | an empty `FileField` or `ImageField` | store `''`, not NULL, even when the column is nullable | Django saves the empty file name. Compare the raw column, never `coalesce` it. |

Calibrated: SQLAlchemy 2.1.10, Alembic 1.20.1, sqlacodegen 5.0.0, psycopg 3.3, PostgreSQL 17.
