---
when: phase=scaffold|port|fix, mode=api, area=data|query
level: must
check: G16
evidence: examples/api-rails-to-go/port/src/db.go
---
# ActiveRecord rows through pgx

The callbacks (counter caches, touch, soft delete, inline jobs) are [rails-to-express](../../rails-to-express/mappings)
`activerecord-*`; this file is how the rows travel in Go.

| id | Rails | Go | Why |
|---|---|---|---|
| data.01 | the views read dozens of columns by name from `select *` | the pgx native interface (`pgxpool`), `rows.Values()` into an ordered object per row, every integer as `int64` | `rows.Values()` keeps each PostgreSQL type (integer arrays as lists, timestamps as `time.Time`); database/sql flattens them to driver values. |
| data.02 | a `timestamp` column keeps microseconds; `json.cache!` versions are made of them | read timestamps as text with six digits (`2006-01-02 15:04:05.000000`), write `time.Now().UTC().Truncate(time.Microsecond)` | The cache version and the three-digit JSON time are cut from the same text. |
| data.03 | `where(id: ids)`, `mentioned_user_ids` (an `integer[]` column) | bind a `[]int32` to `any($1::int[])` and to the column; a `[]string` to `any($1::text[])` | pgx encodes Go slices as PostgreSQL arrays; no string-built `IN` lists. |
| data.04 | callbacks and inline jobs run in model order inside the request | one Go function per callback chain, the statements in that order (counters, touch, notifications, mention replies, references) | The database comparison sees every row; a missing touch shows as a stale fragment. |
| data.05 | `save!` updates only dirty columns, and nothing when none changed | compare the next values with the loaded row and build the `UPDATE` from the changed columns | An `UPDATE` of an unchanged topic would move `updated_at` and expire its cached fragment. |

Calibrated: pgx 5.13, PostgreSQL 17.
