---
when: phase=port|fix, mode=api, area=data
level: should
check: review
evidence: examples/api-django-to-fastapi/port/app/db.py
---
# Django ORM to psycopg 3 and SQL

The port keeps Django's physical schema. Both databases are then compared with the same SQL, and the port can adopt a
database Django migrated.

| id | Django | FastAPI port | Why |
|---|---|---|---|
| data.01 | app label and model name make the table: `accounts.User` is `accounts_user` | the same names in a `create table if not exists` script run at start | Renaming tables hides bugs. Rename after the report is green. |
| data.02 | `ManyToManyField("self", symmetrical=False)` named `followers` | `accounts_user_followers(from_user_id, to_user_id)`: `from_user_id` is the FOLLOWED user | `profile.followers.add(me)` inserts `(profile, me)`. Backwards swaps every follow. |
| data.03 | `on_delete=CASCADE` without a database cascade | delete the dependent rows in one transaction, comments included | Deleting an article removes its soft-deleted comments too: Django's collector runs plain `DELETE`. |
| data.04 | `auto_now_add`, `auto_now` | `datetime.now(timezone.utc)` written by the handler | `auto_now` also fires on `save(update_fields=[..., "updated"])`. |
| data.05 | `DjangoJSONEncoder` | `isoformat(timespec="milliseconds")` and `Z` | UTC, milliseconds cut, not rounded. |
| data.06 | `Article.save()` slug | `slugify` of the title, a random `uuid4().hex[:8]` suffix when taken | `save(update_fields)` computes the slug in memory and writes it only when the title is updated: a body-only `PUT` can print a slug that is not stored. |
| data.07 | `Tag.objects.get_or_create` outside `atomic()` | select, then insert, per tag, before the article transaction | Tags stay behind when the article insert fails. |
| data.08 | `IntegrityError` and `clean_integrity_error` | catch `psycopg.errors.IntegrityError`, read `Key (col)=` from `diag.message_detail` | `409 {"errors": {"email": ["has already been taken"]}}`. Other database errors stay a 500. |
| data.09 | unique index on `email` before `username` | declare `email` first in `create table` | When both clash, Postgres reports the first index. |
| data.10 | `Comment.delete()` stamps `deleted_at` (fixture patch), the manager hides such rows | `update ... set deleted_at`, `where deleted_at is null` in reads | Only the single delete is soft. |
| data.11 | autocommit, no `ATOMIC_REQUESTS` | `ConnectionPool(kwargs={"autocommit": True})` and `with conn.transaction()` where Django has `atomic()` | A side effect that fails after the write leaves the row stored, as in Django. |
| data.12 | psycopg2 and Django's `timezone.now()` | `options=-c timezone=UTC` on every connection | `USE_TZ = True`, `TIME_ZONE = "UTC"`. |

Calibrated: PostgreSQL 17, Django 5.2.1, psycopg 3.3.
