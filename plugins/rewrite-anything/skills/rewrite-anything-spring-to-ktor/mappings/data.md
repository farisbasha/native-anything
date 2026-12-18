---
when: phase=scaffold|port|fix, mode=api, area=data|query
level: must
check: G16
evidence: examples/api-spring-to-ktor/port/src/main/kotlin/realworld/Store.kt
---
# MyBatis and SQLite to Exposed

Exposed's DSL can say what the original's mapper SQL says, but it renders some cases differently from MyBatis. Keep
the original's schema file and its failures. Evidence: Exposed 1.6.2 sources, the port's `Store.kt` and the planted
defects named in each row.

| id | Spring | Ktor | Why |
|---|---|---|---|
| data.01 | Flyway `V1__create_tables.sql` | run the same file (`create table if not exists`) over JDBC at start; Exposed `Table` objects only describe it | `SchemaUtils.create` writes its own DDL; the proof reads the same tables with one SQL on both sides. |
| data.02 | `<foreach open="(" close=")">` over an empty list renders nothing: a SQL error, 500 | check the list before `inList` and throw | Exposed renders an empty `inList` as `FALSE` (`InListOps.kt`), a 200 (defect `empty-in-list-false`). |
| data.03 | sqlite-jdbc writes a `Timestamp` as epoch milliseconds (an integer) | `long("created_at")`, answer ISO-8601 UTC with three fraction digits | The column then holds what the original's holds and sorts the same; Jackson's DateTime serialiser always writes `.SSS` and `Z`. |
| data.04 | `new DateTime()` on a slow stack | a strictly increasing millisecond clock for `created_at` | Two rows in one millisecond reorder lists sorted by `created_at`. |
| data.05 | `UserMapper.update`: `<if test="x != ''">` per column; none left is a SQL error | update the columns whose value is not `""` (null is written); throw when none is left | `bio` can never be cleared. |
| data.06 | `ArticleMapper.update` never writes `updated_at`; delete removes the article row only | the same columns, no cascade | Rows the original keeps are compared. |
| data.07 | MyBatis nested result maps: one row per tag, merged by article id in first-seen order; the feed's `limit` counts joined rows and has no `order by` | select the joined rows with `.limit().offset()` and merge them in a `LinkedHashMap` | The feed's page and order follow SQLite's row order, as in the original. |
| data.08 | `<where>` with `<if>`s drops a leading `AND` | `listOfNotNull(conditions).reduceOrNull { a, b -> a and b }`, `where` only when one is present | Exposed refuses a second `where` on a query (`WHERE clause is specified twice`). |
| data.09 | `@Transactional` on `save`: tags, links and article in one transaction; a null tag rolls it back | one `transaction {}` per handler on `Dispatchers.IO` | `edge/06` leaves no tag behind on either side. |

Calibrated: Exposed 1.6.2, sqlite-jdbc 3.55 (port) against MyBatis 3 and sqlite-jdbc 3.36.
