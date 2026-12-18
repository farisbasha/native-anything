---
when: phase=scaffold|port|fix, mode=api, area=data|query
level: must
check: G16
evidence: examples/api-laravel-to-go/port/src/db.go
---
# Eloquent to database/sql

Send the statements Eloquent sends: `log_statement = all` on the original's PostgreSQL shows them (port log entry 11). Use `database/sql` with the `pgx/v5/stdlib` driver and SQL written by hand:
Eloquent builds the dirty-column `UPDATE` and variable `IN` lists at run time, which a generator of fixed queries
(sqlc) cannot express.

| id | Laravel | Go | Why |
|---|---|---|---|
| data.01 | the migrations, the fixture's `comments.deleted_at` included | the tables as `pg_dump --schema-only` prints them, foreign keys with `ON DELETE CASCADE`, created at start | Deleting an article removes its comments, tag links and favorites in the database. |
| data.02 | `author_follower`: `followers()` uses `follower_id` for the followed user and `author_id` for the follower | the same columns | Backwards, every follow and the feed are inverted. |
| data.03 | relations without `orderBy` (`$article->tags`, `$article->comments`, `Tag::all()`): `select * from "tags"`, `select "tags".*, ... pivot columns` | the same statement with the same select list, no `ORDER BY` added | PostgreSQL's plan decides the order; `select "name" from "tags"` may be read from the unique index, in name order. |
| data.04 | `syncWithoutDetaching`: read the pivot rows, insert the missing one; the event only when a row was attached | the same two statements; the mail only after an insert | Planted defect `follow-mail-every-time`. |
| data.05 | `whereIn('id', [])` writes `0 = 1` | build the `IN` list at run time and write `0 = 1` when it is empty | `in ()` is a syntax error in PostgreSQL. |
| data.06 | `timestamps()` are `timestamp(0)`; a resource prints Carbon as `2026-12-16T10:00:00.000000Z` | write `2006-01-02 15:04:05` in UTC, print `2006-01-02T15:04:05.000000Z` from `sql.NullTime` | `time.RFC3339` drops the fraction (planted defect `timestamps-rfc3339`). |
| data.07 | `$model->update($attrs)`: only dirty attributes, then `updated_at`; nothing dirty, no query | compare with the row first | An update that changes nothing keeps `updatedAt`. |
| data.08 | `SoftDeletes`: `delete()` stamps `deleted_at` and `updated_at`; reads add `deleted_at is null` | the same | Planted defect `comment-hard-delete`. |
| data.09 | resources add `favorited` and `following` only for a signed-in viewer (`$this->when(...)`) | set the key only when there is a viewer; with structs, a pointer and `omitempty` | A plain `bool` field always writes the key (planted defect `favorited-for-anonymous`). |

Calibrated: Laravel 9.17, PostgreSQL 17, pgx 5.13.
