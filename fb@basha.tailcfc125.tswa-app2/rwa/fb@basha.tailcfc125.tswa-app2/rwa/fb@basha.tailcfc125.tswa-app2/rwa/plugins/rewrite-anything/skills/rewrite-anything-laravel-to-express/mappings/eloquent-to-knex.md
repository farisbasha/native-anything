# Eloquent to Knex

Models, relations and scopes become query-builder calls. Keep the schema first and the ORM second: when the
Express service uses the same tables, `rwa parity api` can compare the database with one SQL text per table
and any difference is a behaviour difference, not a naming difference.

| Laravel | Express (Knex, PostgreSQL) | Why |
|---|---|---|
| `Schema::create(...)` migrations | One Knex migration with the same tables and column names | Lets the new service adopt the old database. Port only tables the API uses; note what you left out. |
| `$table->timestamps()` | `timestamp('created_at', {precision: 0, useTz: false})` and an app-side `now()` truncated to seconds | Laravel stores seconds without a zone. Knex defaults to `timestamptz`, whose text form adds `+00` and leaked into the JSON in the sample port. |
| `foreignId()->constrained()->onDelete('cascade')` | `references(...).onDelete('CASCADE')` | Deletes of parents rely on the database. Do not replace it with application code. |
| `belongsToMany` pivot with swapped keys | Read the relation's two key arguments, not its name | In the sample the relation `followers()` stores the follower in `author_id`. The DB mapping SQL must follow the columns. |
| `firstOrCreate(['name' => $n])` + `syncWithoutDetaching` | select, insert if missing, then `insert ... on conflict do nothing` | Same idempotence, still no transaction (see below). |
| `latest()->limit()->offset()` | `orderBy('created_at', 'desc')` only | Ties in one second come back in an unspecified order on both sides. Expect them as noise. |
| `whereHas('tags', fn ...)` | `whereExists(subquery)` | A join would duplicate rows. |
| `$model->update($attrs)` | Compare with the stored values and write only what changed, then set `updated_at` | Eloquent skips the write, and `updated_at`, when nothing is dirty. |
| `use SoftDeletes` | A `deleted_at` column, `whereNull('deleted_at')` on reads, `update({deleted_at})` on delete | The response to a delete is the same either way. Only a database diff sees that the row is still there. |
| `$article->delete()` with cascade | `delete` the parent row | Cascade removes soft-deleted children for good. Check that this is what you want to keep. |
| No `DB::transaction` in the controller | Keep it that way first, note it in `MAPPING.md` | A rewrite that adds a transaction changes what survives a failing listener. Decide on purpose. |
| `Carbon` JSON dates | Print `YYYY-MM-DDTHH:mm:ss.000000Z` in UTC from one formatter | Compare against a real response. The first sample port printed `+00.000000Z` and the report caught it. |

Evidence: [migration](../../../examples/api-laravel-express/express/migrations/20260101000000_create_tables.ts),
[queries](../../../examples/api-laravel-express/express/src/routes/articles.ts),
[logical table mapping in the parity config](../../../examples/api-laravel-express/laravel-vs-express.api.json).
