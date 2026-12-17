---
when: phase=scaffold|port|fix, mode=api, area=data
level: should
check: review
evidence: examples/api-spring-to-go/port/src/store/queries.sql
---
# Spring Boot to Go: data, transactions and pagination

How MyBatis mappers, Flyway and `@Transactional` map to sqlc and `database/sql`. Every row was exercised by the
RealWorld port in `examples/api-spring-to-go/port`.

| id | Spring | Go | Why | Seen in |
|---|---|---|---|---|
| data.01 | Flyway `V1__create_tables.sql` | the same DDL in `store/schema.sql`, embedded (`//go:embed`) and run at start with `if not exists` | One SQL per logical table reads both sides in the proof config. | the six logical tables of the report |
| data.02 | a static MyBatis statement (`<select id="findById">`) | one `-- name: UserByID :one` query in `queries.sql`, `sqlc generate` writes the typed method | sqlc is the Go form of a mapper: SQL first, typed methods second. Keep the SQL text, joins and the missing `order by`. | every endpoint |
| data.03 | `<where>`, `<set>`, `<foreach>` | build those statements by hand in one file (`mapper.go`) next to the generated code | sqlc cannot express MyBatis rendering: a leading `AND` is dropped, an empty `<set>` or `<foreach>` leaves broken SQL. | `flow/11-list-articles`, `flow/12-list-by-tag`, `flow/13-list-by-author` |
| data.04 | `<foreach>` over an empty list | render nothing, so SQLite answers a syntax error and the request a 500 | Do not use `sqlc.slice` here: for an empty list it writes `NULL` into the statement (checked in sqlc 1.31 output), which turns the original's 500 into a 200. | `feed/07-main-checks-feed`, `flow/42-dan-feed-no-articles-in-page` (500 on both sides) |
| data.05 | MyBatis nested `<collection>` (one article, many tag rows) | `groupArticles`: merge rows by id, keep the first-seen article order, collect tags in row order | `limit` and `offset` over joined rows count rows, not articles (feed). | `flow/18-feed`, `flow/07-create-article` (five tags) |
| data.06 | `java.sql.Timestamp` in SQLite through sqlite-jdbc | sqlc override `db_type: TIMESTAMP` to `go_type: int64`, write `time.Now().UnixMilli()` | sqlite-jdbc stores integer milliseconds and sqlc maps `TIMESTAMP` to `time.Time`; with `int64` the port reads and writes the same integers. | the `articles` and `comments` timestamps in every answer |
| data.07 | nullable columns | `emit_pointers_for_null_types: true`: `*string` | `sql.NullString` needs a conversion at every JSON field. | not reached as `null` (see json.03); the type is what sqlc writes for nullable columns |
| data.08 | `@Transactional` | `inTx(ctx, func(q *store.Queries, tx *sql.Tx) error)` with `q.WithTx(tx)`; roll back on any error | With one open connection, a query through `db` instead of `tx` waits for the connection the transaction holds. | `edge/06-null-tag-after-new-tag`, `edge/07` (the new tag is not stored on either side); defect `tags-not-stored` |
| data.09 | one JDBC connection under the proof's sequential load | `db.SetMaxOpenConns(1)`, `busy_timeout(3000)` | SQLite allows one writer; a pool of writers answers `SQLITE_BUSY`. | not checked by the proof (one request at a time); it is what the original's single connection gives |
| data.10 | `UUID.randomUUID()` | `github.com/google/uuid` `NewString()` | Ids are masked by the comparator; the format must still be a UUID. | every create (ids are masked) |
| data.11 | a SQLite driver | `modernc.org/sqlite` (pure Go, `CGO_ENABLED=0`) | The image builds without a C toolchain and runs on `debian:bookworm-slim`. | the port image (`rig/Dockerfile.new`) |
| data.12 | `NOT NULL` violation inside the transaction (a `null` tag) | return an error from the transaction function | The original rolls back and answers 500; the port must not write half the tags. | `edge/06-null-tag-after-new-tag`, the `tags` table |

Evidence: [queries.sql](../../../examples/api-spring-to-go/port/src/store/queries.sql), [sqlc.yaml](../../../examples/api-spring-to-go/port/sqlc.yaml),
[mapper.go](../../../examples/api-spring-to-go/port/src/mapper.go), [db.go](../../../examples/api-spring-to-go/port/src/db.go),
the [proof report](../../../examples/api-spring-to-go/results/proof-report.v0.json). Versions: MyBatis 2.2.2,
sqlite-jdbc 3.36, sqlc 1.31, modernc.org/sqlite 1.64 (**calibrated**).
