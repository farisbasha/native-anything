---
when: phase=scaffold|port|fix, mode=api, area=data|query
level: must
check: G16
evidence: examples/api-express-to-axum/port/src/db.rs
---
# Sequelize to sqlx

The port keeps the original's tables and replaces Sequelize with sqlx's runtime queries (`sqlx::query`, no
compile-time macros, so the build needs no database). Evidence: the port, the original's query log (Sequelize
`logging`), and the oracle rows cited below from `examples/api-express-to-axum/results`.

| id | Sequelize | sqlx | Why |
|---|---|---|---|
| data.01 | `sequelize.sync()` creates the tables | `CREATE TABLE IF NOT EXISTS` copied from `pg_dump --schema-only` of the original's database, quoted camelCase names kept | The proof's logical tables then use one SQL for both sides. Do not derive the DDL from the model files: sync adds the FKs and their `ON DELETE` rules. |
| data.02 | a query with no `ORDER BY` (`getTagList`, the include joins, `getComments`, `Tag.findAll`) | send the SQL of the ORM's log as it is | The array order is Postgres' plan order: `GET /articles/:slug` lists `["Test Tag","flow"]` after a create that sent `["flow","Test Tag"]`. A rewritten query can reorder it. |
| data.03 | WHERE values are written into the SQL | **bind by default** (`$1`). Only where a wrong-typed value must give Postgres' type error, write a literal through one escaping function (`''` for `'`), never a bare `format!` of request text; `undefined` is `WHERE parameter "email" has invalid "undefined" value` | A bound parameter changes the text: comment id `UNSET_comment_id` must answer `invalid input syntax for type integer`, email `12345` `operator does not exist: character varying = integer`. Literals risk injection: return to binds once those answers are an intended difference. |
| data.04 | `findAndCountAll` with a many-to-many include | `count("Article"."id")` over the same joins, no `DISTINCT` | The count is article-tag rows: one article with two tags answers `articlesCount: 2`. Seeded defect `count-distinct`. |
| data.05 | `limit: parseInt(limit)`, `offset: offset * limit` | JavaScript's `parseInt` and `Number`, printed into the SQL as JavaScript prints numbers (`NaN`, `-3`, `4.5`) | `limit=-1` is `LIMIT must not be negative`, `limit=abc` is `column "nan" does not exist`, `limit=0x2` is 2. Seeded defect `negative-limit-clamped`. |
| data.06 | a truthy limit with a many-to-many include | the article query in a subquery with LIMIT, the joins outside; a limit of 0 or NaN puts LIMIT on the joined rows | Sequelize switches shape on the limit's truthiness; `limit=0` answers no articles but the full count. |
| data.07 | `Article.create`, the tag loop, then `setAuthor` | the same statements, no transaction | A failing loop leaves an article without author; every later list that reaches it answers 500 `toAppend.hasFollower is not a function` (`flow/11`). Seeded defect `rollback-on-tag-failure`. |
| data.08 | `instance.save()` | UPDATE only the changed attributes plus `updatedAt`; with no change, no query and no new `updatedAt` | `PUT` with only `tagList` keeps `updatedAt` (`articles/13`). |
| data.09 | answers after `create` and after `save` | create answers the row of `RETURNING`; save answers the values as the request sent them | `{"bio":12}` is stored as `"12"` and answered as `12` (`quirks/12`). |
| data.10 | timestamps from a JavaScript `Date` | `Utc::now().trunc_subsecs(3)`, written by the handler, formatted `%Y-%m-%dT%H:%M:%S%.3fZ` | Millisecond precision on both sides; `setAuthor` stamps `updatedAt` again. |
| data.11 | `create` leaves out undefined attributes | build the column list from the attributes present; `null` is written | `bio` absent stays NULL; the DB compare reads it. |

Calibrated: Sequelize 6.37, sqlx 0.8, Postgres 17.
