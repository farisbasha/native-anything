---
when: phase=scaffold|port|fix, mode=api, area=data
level: must
check: `rwa prove api` reports no db finding; review the schema-only pg_dump diff
evidence: examples/api-nextjs-to-laravel/port/database/migrations/2025_05_01_000000_create_saas_starter_tables.php
---
# Database: same schema, same rows

| id | Next.js | Laravel | Why |
|---|---|---|---|
| data.01 | Drizzle (or Prisma) schema and its SQL migrations | one Laravel migration that produces the **same** schema; check it with a schema-only `pg_dump` of both databases (the `migrations` table aside) | the same seed must load into both, and the DB comparison reads both with one query |
| data.02 | `serial` keys, constraint names (`users_email_unique`, `<table>_<col>_<ref>_id_fk`) | `increments`, and the names passed to `unique()` and `foreign()` | Laravel's own names differ; a dump diff shows them |
| data.03 | `timestamp` without precision, `DEFAULT now()` | `Schema::defaultTimePrecision(null)` in the migration, `->default(DB::raw('now()'))` | Laravel's `timestamp()` is `timestamp(0)`, and a `null` precision falls back to that default: every time loses its milliseconds |
| data.04 | rows written by the database's defaults | `public $timestamps = false` on the models | Eloquent writes `created_at` and `updated_at` itself, in its own precision |
| data.05 | `postgres` reads `timestamp` as the Node process's local time | run both sides, and the database, in UTC (`TZ=UTC`) | on a host that is not UTC the port's "5 hours ago" read "just now" |
| data.06 | one seed for both sides | dump it once from the original's own migration and seed script; load the same file after every reset | bcrypt salts and serial ids differ between two runs of a seed script |
| data.07 | Drizzle relational queries (`with: { teamMembers: ... }`) | explicit queries with `orderBy('id')` | without an order PostgreSQL may return the members in another order after an update |
