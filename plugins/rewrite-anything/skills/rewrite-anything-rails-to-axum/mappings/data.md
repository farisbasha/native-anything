---
when: phase=scaffold|port|fix, mode=api, area=data|query
level: must
check: G16
evidence: examples/api-rails-to-axum/port/src/db.rs
---
# ActiveRecord rows in sqlx

The callbacks (counter caches, touch, soft delete, jobs) are `rails-to-express/activerecord-*`; this file is how the
rows travel in Rust. General rules (sqlx crates, runtime queries) are `stacks/rust` `setup.06`.

| id | Rails | Axum | Why |
|---|---|---|---|
| data.01 | a model is a bag of attributes read by name in views and callbacks | fetch `select *` into a JSON map per row, converting each column by its PostgreSQL type | Dozens of columns per table; structs for every shape would be a rewrite of the models, not a port. |
| data.02 | `timestamp` columns hold microseconds; `cache_key` and JSON read them | convert `TIMESTAMP` to text `YYYY-MM-DD HH:MM:SS.ffffff` | JSON prints three digits, cut; the fragment cache version needs all six (`rails-to-express/render.05`, `render.06`). |
| data.03 | ActiveRecord binds with the column's type | bind every value with a typed enum (integer, text, boolean, timestamp, integer array) | sqlx sends parameter types; a text bind into a boolean column is a database error (`lock_node`, PORT-LOG entry 4). |
| data.04 | `mentioned_user_ids integer[]`, `any($1::int[])` | `Vec<i32>` binds; `int4` arrays read back as numbers | `serial` columns are `int4`; an `i64` array is `int8[]` and does not compare. |
| data.05 | `db:schema:load` creates the tables | create them at start when `users` is missing; the rig loads `seed.sql` after | The seed is the same rows on both sides. |

Calibrated: PostgreSQL 17, sqlx 0.8.6.
