---
when: phase=scaffold|port|fix, mode=api, area=data|query
level: must
check: G16
evidence: examples/api-django-to-go/port/src/store.go
---
# Django ORM to pgx

| id | Django | Go | Why |
|---|---|---|---|
| data.01 | the migrations' tables with Django's names (`accounts_user`, `articles_article` ...) | the same DDL, `create table if not exists`, run once at start with `pool.Exec` (simple protocol, several statements) | The proof's logical tables use one SQL per side, and the port can adopt a database Django migrated. |
| data.02 | `profile.followers.add(request.user)`: the many-to-many is declared on the followed side | `accounts_user_followers.from_user_id` is the FOLLOWED user, `to_user_id` the follower | Backwards, every follow and the feed are inverted (planted defect `follow-direction-reversed`). |
| data.03 | `Article.save()` recomputes the slug from the title on every save; a taken slug gets `-` and 8 hex characters (`uuid4().hex[:8]`) | `slugFor` before every write; an update without a title still recomputes it and prints it, but does not write it | Two articles with the same title both get 201. |
| data.04 | `Tag.objects.get_or_create` per name, before and outside the article's `transaction.atomic()` | autocommit select then insert per tag on the pool, then `pool.Begin` for the article and its links | A failed article insert leaves its tags behind. |
| data.05 | `queryset[offset:offset + limit]`: a negative bound raises (500); an empty slice runs no query; the count runs anyway | 500 for a negative bound, skip the page query when `stop <= offset` | Probes `pagination` (`limit=-1`, `offset=-1`; planted defect `negative-window-clamped`). |
| data.06 | the comment retention fixture: delete stamps `deleted_at`, the manager hides stamped rows | `update ... set deleted_at = now()`; `deleted_at is null` in every read | The row stays (planted defect `comment-hard-delete`). |
| data.07 | deleting an article: Django's collector deletes comments, tag links and favorites itself (no `ON DELETE CASCADE`) | the four deletes in one transaction | Soft-deleted comments go too. |
| data.08 | `DjangoJSONEncoder` (Django 5.2.1 `django/core/serializers/json.py`): `isoformat()`, the microseconds cut to milliseconds only `if o.microsecond`, `+00:00` as `Z`; so no fraction at all when the microsecond is 0 | `t.UTC().Truncate(time.Microsecond)`, then `"2006-01-02T15:04:05.000Z"` (Go's layout cuts, it does not round) or `"2006-01-02T15:04:05Z"` | `time.RFC3339Nano` keeps nine digits and drops trailing zeros: the judge keeps a timestamp's shape (planted defect `rfc3339nano-times`). |
| data.09 | psycopg's `IntegrityError` and `clean_integrity_error` | `*pgconn.PgError`: SQLSTATE class `23`; the column from `Key (col)=` of `Detail`, 409 `has already been taken` | The email's unique index comes first in the DDL, so a clash on both reports `email`. |
| data.10 | an empty list prints `[]` (`sorted(...)`, list comprehensions) | start every answered slice as `[]T{}`; a nil slice encodes as `null` | Planted defect `nil-tag-slice`. |

Calibrated: PostgreSQL 17, Django 5.2.1, pgx 5.13.
