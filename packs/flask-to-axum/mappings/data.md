---
when: phase=scaffold|port|fix, mode=api, area=data|query
level: must
check: G16
evidence: examples/api-flask-to-axum/port/src/db.rs
---
# SQLAlchemy 1.3 on SQLite to sqlx-sqlite

The port keeps the original's SQLite file layout and sends the statements its ORM sends. Read them from the
original itself: a wrapper that sets `SQLALCHEMY_ECHO = True` before `create_app` logs every statement.
General rules (sqlx crates, runtime queries, DDL at start) are `stacks/rust` `setup.06`.

| id | Flask | Axum | Why |
|---|---|---|---|
| data.01 | `db.create_all()` | the DDL it emits (`.schema` of a database it created), `CREATE TABLE IF NOT EXISTS` at start | `id INTEGER NOT NULL ... PRIMARY KEY (id)` is a rowid alias: a deleted last id is reused on both sides. |
| data.02 | Python's `sqlite3` never turns on foreign keys | `SqliteConnectOptions::foreign_keys(false)` | sqlx turns them on; `followers_assoc` references the non-unique `userprofile.user_id`, so every follow fails with `foreign key mismatch` (PORT-LOG entry 6). |
| data.03 | lists without `ORDER BY`: `FROM tags`, `FROM tags, tag_assoc`, `FROM users, article JOIN ...` | the logged SQL with its FROM clause as written | SQLite's plan sets the order; `GET /api/tags` answers creation order (seeded defect `tags-by-name`). |
| data.04 | `Query.all()` returns each entity once | de-duplicate rows by id after LIMIT and OFFSET | `?favorited=` crosses `users` with the join: one row per user. |
| data.05 | `Article.is_favourite` counts `article, favoritor_assoc` for the viewer; `favorited` tests that count `== 1` | the same two queries, not "did this reader favorite this article" | A second favorite is ignored and `favorited` is true on every article for a reader with one (seeded defects `favorite-per-article`, `favorited-this-article`). |
| data.06 | `DATETIME` stored as `YYYY-MM-DD HH:MM:SS.ffffff`; marshmallow dumps `isoformat()` with `+00:00` | the same text in the file; no fraction in the answer when it is zero | Python drops `.000000`. |
| data.07 | deleting an article first sets `comment.article_id` to NULL (NOT NULL): 500, nothing deleted | refuse with the 500 page when comments exist; otherwise delete tag and favorite links, then the article | `flow/22b` (seeded defect `delete-article-with-comments`). |
| data.08 | `.first()` on None, `.delete()` on None, an unhandled `IntegrityError` | the 500 page | Deleting a missing article or someone else's comment is 500, not 404 (seeded defects `delete-missing-404`, `comment-delete-any-author`). |

Calibrated: SQLAlchemy 1.3.24, SQLite 3, sqlx 0.8.6.
