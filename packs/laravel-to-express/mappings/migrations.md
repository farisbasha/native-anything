---
when: phase=scaffold|port|fix, mode=api, area=data|schema
level: should
check: review
evidence: examples/api-laravel-express/express/migrations/20260101000000_create_tables.ts
---
# Migrations, data and the database diff

| id | Laravel | Express | Why |
|---|---|---|---|
| schema.01 | `php artisan migrate` at container start | A Knex migration run at start | Same schema first. Rename or split tables in a later step, with the diff still green. |
| schema.02 | `migrate:fresh` as the reset | Drop the schema, recreate it, run migrations | `rwa parity api` needs a clean database before each run. |
| schema.03 | `.env` per environment | Env variables read in one `config.ts` | Put the sink addresses in env so the rig can set them. |
| schema.04 | `DB_CONNECTION=mysql` | `psql` and `mysql` clients both work as DB connections for the diff | A MySQL to PostgreSQL move changes collation and boolean handling; see the notes in the example README. |
| schema.05 | Eloquent hides table names | Write one SELECT per logical table for each side | One row per natural key (username, article title, follower + followed), never the surrogate id. |
| schema.06 | Soft-deleted rows | Map a `deleted` column so retention differences are reported | A DELETE answered 200 on both sides can still leave a row on one side. |

Evidence: [DB mapping in the config](../../../examples/api-laravel-express/laravel-vs-express.api.json),
[migration](../../../examples/api-laravel-express/express/migrations/20260101000000_create_tables.ts),
[rig reset](../../../examples/api-laravel-express/rig/rig.sh).
