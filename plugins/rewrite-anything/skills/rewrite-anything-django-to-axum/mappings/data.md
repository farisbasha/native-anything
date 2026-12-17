---
when: phase=scaffold|port|fix, mode=api, area=data|query
level: must
check: G16
evidence: examples/api-django-to-axum/port/src/db.rs
---
# Django ORM to sqlx

| id | Django | Axum | Why |
|---|---|---|---|
| data.01 | the migrations' tables, `bigserial` ids, Django's names (`accounts_user`, `articles_article` ...) | the same DDL, `create table if not exists`, at start | The proof's logical tables then use one SQL per side; the port can adopt a database Django migrated. |
| data.02 | `profile.followers.add(request.user)`: the many-to-many is declared on the followed side | `accounts_user_followers.from_user_id` is the FOLLOWED user, `to_user_id` the follower | Backwards, every follow and the feed are inverted. |
| data.03 | `Article.save()` recomputes the slug from the title on every save; a taken slug gets `-` and 8 hex characters | the same, and an update prints the recomputed slug even when it only writes it with a new title | Two articles with the same title both get 201 (`errors-articles/12`). |
| data.04 | `Tag.objects.get_or_create` outside the article transaction | select, then insert, per tag, before the transaction | A failed article insert leaves its tags behind. |
| data.05 | `queryset[offset:offset + limit]`: a negative bound raises, an empty slice runs no query | 500 for a negative bound; skip the select but still count | probes `pagination`. |
| data.06 | the comment retention fixture: delete stamps `deleted_at`; the manager hides stamped rows | `update ... set deleted_at`; `deleted_at is null` in reads | The row stays; seeded defect `comment-hard-delete`. |
| data.07 | deleting an article: Django's collector deletes comments, tags links and favourites itself (no `ON DELETE CASCADE`) | the four deletes in one transaction | Seeded defect `article-delete-keeps-comments`. |
| data.08 | `DjangoJSONEncoder` | ISO 8601 UTC, microseconds cut to milliseconds, `Z` | Cut, not rounded. |
| data.09 | psycopg's `IntegrityError` and `clean_integrity_error` | SQLSTATE class `23`; the column from `Key (col)=` of the detail, 409 `has already been taken` | The email's unique index comes first in the DDL, so a clash on both reports `email`. |

Calibrated: PostgreSQL 17, Django 5.2.1, sqlx 0.8.6.
