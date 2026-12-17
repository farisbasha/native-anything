---
when: phase=scaffold|port|fix, mode=api, area=data|query
level: must
check: G16
evidence: examples/api-spring-to-axum/port/src/db.rs
---
# MyBatis and SQLite to sqlx

| id | Spring | Axum | Why |
|---|---|---|---|
| data.01 | Flyway `V1__create_tables.sql` | the same DDL as `create table if not exists`, run at start | The proof's logical tables then use one SQL on both sides. |
| data.02 | `jdbc:sqlite:dev.db` with no journal setting (SQLite's rollback journal) | name the journal mode (`journal_mode(Delete)`), one connection, `busy_timeout` | sqlx 0.8 leaves the mode alone unless asked (`sqlx-sqlite` `options/mod.rs`), but sqlx before 0.7 switched new files to WAL; naming it keeps the file readable by the proof's read-only reader whatever version is resolved. |
| data.03 | MyBatis `select` without `order by` (feed, tags, comments) | the mapper's SQL as written, joins included | The array order is visible; the feed's `limit` counts joined rows (one per tag). |
| data.04 | `<foreach open="(" close=")">` over an empty list renders nothing | build the same `in` list and let the empty case fail: the original answers 500 | The feed of a user whose followed authors have no article in the page is a 500 (PORT-LOG entry 3). |
| data.05 | `<where>` drops a leading `AND` | join the conditions, then strip one leading `AND ` | `?author=x` alone produces `where AU.username = ?`. |
| data.06 | `UserMapper.update`: `<if test="x != ''">` per column | update the columns whose value is not `""`; none left is a SQL error (500) | `bio` can never be cleared; the default `bio` is `""`. |
| data.07 | `ArticleMapper.update` never writes `updated_at`; deleting an article leaves tags, favourites and comments | the same columns, no cascade | Rows the original keeps are compared in the database tables. |
| data.08 | timestamps written as epoch milliseconds | bind `i64` milliseconds, answer ISO-8601 UTC with milliseconds | Reading them as a SQLite date type fails on the original's values. |
| data.09 | `System.currentTimeMillis()` on a slow stack | a strictly increasing millisecond clock for `created_at` | A fast port can give two rows the same millisecond; lists order by `created_at`, so a tie reorders them. |

Calibrated: MyBatis 3, SQLite 3, sqlx 0.8.6.
