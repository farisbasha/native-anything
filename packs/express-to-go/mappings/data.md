---
when: phase=scaffold|port|fix, mode=api, area=data
level: should
check: review
evidence: packs/express-to-go/proof/PORT-LOG.md
---
# Express to Go: Sequelize to pgx and sqlc

How Sequelize's queries, value handling and errors map to pgx with sqlc. "Seen in" names the request or seeded defect
that shows each row.

| id | Sequelize 6 on Postgres | Go | Why | Seen in |
|---|---|---|---|---|
| data.01 | `sequelize.sync({ alter: true })` creates the schema at start | take the schema from `pg_dump -s` of the original's database after a run; run it when `Users` is missing | The migrations folder of a Sequelize app is often not what `sync` creates (here: no join tables). | entry 1; the six logical tables |
| data.02 | the statements Sequelize sends | log them once (`log_statement=all`), keep their text for every statement whose order or errors matter | Without `ORDER BY` the row order is Postgres's; the same statement gives the same order. | entry 2; `articles/09` tag order |
| data.03 | fixed statements by id | sqlc (`engine: postgresql`, `sql_package: pgx/v5`) with the logged SQL and `$n` for the ids | Typed methods, the same text. | every endpoint |
| data.04 | `where: { email: value }` with a JS value: inlined as a literal (`'x'`, `12345`, `true`, `IS NULL`, `IN (...)`) | `whereEq`: render the literal the same way; undefined is "WHERE parameter \"email\" has invalid \"undefined\" value" | A number becomes "operator does not exist: character varying = integer", a Postgres error the original answers as 500. | probes `field-wrong-type`, `field-missing`; `edge/09` |
| data.05 | `LIMIT x OFFSET y` rendered whenever not null, NaN included | write `LIMIT` and `OFFSET` as `numberString` literals | `LIMIT NaN` is "column \"nan\" does not exist"; a negative one is Postgres's message. | probes `pagination-limit-abc`, `pagination-limit-1` |
| data.06 | `findAndCountAll` with `include` | count with the same joins: one per joined tag row | `articlesCount` counts an article once per tag. | defect `count-distinct-articles` |
| data.07 | `Model.create` answers with the row Postgres returns; `save` answers with the values as set | read `RETURNING` on create only | `description: 4` is `"4"` after create and `9` after update. | `edge/22`, `edge/37`, `edge/38`; entry 8 |
| data.08 | node-pg bind values: numbers and booleans as their JS text | `pgText` | Postgres stores `"12345"` for a numeric username. | `edge/03` |
| data.09 | Sequelize's schema check: an object or array in a STRING or TEXT column | "string violation: bio cannot be an array or an object" (500) | Not the app's own ValidationError, so not a 422. | `edge/08`, `edge/16` |
| data.10 | Postgres errors as `error.message` | `pgconn.PgError.Message` | "invalid input syntax for type integer: \"x\"" for a comment id that is not a number. | collection `comments/06`; `edge/39`, `edge/40` |
| data.11 | no transaction: `Article.create` then the tag loop then `setAuthor` | the same order, no transaction | A failing tag leaves an article with no author; later lists answer 500. | entry 4; `flow/11-list-articles` |
| data.12 | `slugify`: `trim().toLowerCase().replace(/\W|_/g, "-")` | the same over UTF-16 units, with JS's trim and lower-case | One emoji is two dashes (two UTF-16 units). | `edge/22`, `edge/25` |
| data.13 | `ORDER BY "createdAt"` over rows the original writes milliseconds apart | a millisecond clock that never repeats | A Go port writes faster: two rows with one `createdAt` sort either way, a page boundary then differs. | entry 10; 12 clean baselines |

Evidence: [the port](../../../examples/api-express-to-go/port), [queries.sql](../../../examples/api-express-to-go/port/src/store/queries.sql),
[sqlx.go](../../../examples/api-express-to-go/port/src/sqlx.go), entries 1, 2, 4, 8 and 10 of [the port log](../proof/PORT-LOG.md).
Versions: Sequelize 6.37.8, pg 8.20, pgx 5, sqlc 1.31, Postgres 17 (**calibrated**).
