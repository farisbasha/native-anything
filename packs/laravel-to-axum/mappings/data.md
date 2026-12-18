---
when: phase=scaffold|port|fix, mode=api, area=data|query
level: must
check: G16
evidence: examples/api-laravel-to-axum/port/src/db.rs
---
# Eloquent to sqlx

Read the statements from the original itself: `log_statement = all` on its PostgreSQL logs every query Eloquent
sends. General rules (sqlx crates, runtime queries, DDL at start) are `stacks/rust` `setup.06`.

| id | Laravel | Axum | Why |
|---|---|---|---|
| data.01 | the migrations, the fixture's `comments.deleted_at` included | the tables as `pg_dump --schema-only` prints them, foreign keys with `ON DELETE CASCADE`, at start | Deleting an article removes its comments, tags links and favorites in the database. |
| data.02 | `author_follower`: `followers()` uses `follower_id` for the followed user and `author_id` for the follower | the same columns | Backwards, every follow and the feed are inverted. |
| data.03 | relations without `orderBy` (`$article->tags`, `$article->comments`, `Tag::all()`) | the logged SQL as it is | PostgreSQL's plan decides the order (seeded defect `tags-by-name`). |
| data.04 | `syncWithoutDetaching`: read the pivot rows, insert the missing one | the same two statements; the follow mail only when a row was inserted | A second follow sends no mail (`fx-dave-follows-carol-again`; seeded defect `follow-mail-every-time`). |
| data.05 | `whereIn('id', [])` writes `0 = 1` | the feed of a user who follows nobody sends that query | An empty feed with its limit and offset. |
| data.06 | `timestamps()` are `timestamp(0)`; a resource prints Carbon as `2026-12-16T10:00:00.000000Z` | write `Y-m-d H:i:s`, print six zero digits | |
| data.07 | `$model->update($attrs)`: only dirty attributes, then `updated_at`; nothing dirty, no query | compare with the row first | An update that changes nothing keeps `updatedAt`. |
| data.08 | `SoftDeletes` on comments: `delete()` stamps `deleted_at` and `updated_at`; reads add `deleted_at is null` | the same | Seeded defect `comment-hard-delete`. |
| data.09 | resources add `favorited` and `following` only for a signed-in viewer (`$this->when(...)`) | leave the key out for an anonymous reader | Seeded defects `favorited-for-anonymous`, `following-for-anonymous`. |

Calibrated: Laravel 9.17, PostgreSQL 17, sqlx 0.8.6.
