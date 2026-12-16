# Django ORM to Knex: models, relations, migrations

Keep Django's physical schema first. The new service then adopts the old database as is, and the database
diff compares the same tables on both sides.

| Source | Target | Why |
|---|---|---|
| App label + model name gives the table: `accounts.User` is `accounts_user`, `articles.Article` is `articles_article` | Use these names in Knex | A cutover that renames tables needs a data migration and hides bugs. Rename after the report is green. |
| `ForeignKey(User)` | `<name>_id bigint not null references accounts_user(id)` with an index | Django adds the index itself. `ON DELETE` is not set in the database: the collector deletes dependent rows in Python. |
| `on_delete=models.CASCADE` | Delete the dependent rows yourself, in one transaction | Django's FKs are `DEFERRABLE INITIALLY DEFERRED` with no `ON DELETE CASCADE`. Deleting an article removes its comments, favorites and tag links, comments included, with plain `DELETE`. |
| `ManyToManyField(Tag)` | Join table `<table>_<field>` with `id`, `<model>_id`, `<other>_id`, unique pair | The table has its own `id` column. Keep it. |
| `ManyToManyField("self", symmetrical=False)` named `followers` | `accounts_user_followers(from_user_id, to_user_id)` | `from_user_id` is the user that declares the field, the **followed** user. `to_user_id` is the follower. `profile.followers.add(me)` inserts `(profile, me)`. Getting this backwards swaps every follow. |
| `DateTimeField(auto_now_add=True)` | `timestamptz not null`, value `clock_timestamp()` | `USE_TZ = True` stores timestamptz in UTC. `auto_now` sets the value on every `save()`, including `save(update_fields=[..., "updated"])`. |
| `CharField(max_length=60)` | `varchar(60)` | An insert that is too long fails in the database (`DataError`, a 500). Only fields that pydantic also limits answer 422. |
| `TextField(blank=True)` on a non-null column | `text not null`, store `''` | The API prints `null` for `''` (`bio or None`). Keep the stored value, not the printed one, or the database diff shows `null` against `''`. |
| `Manager.from_queryset(ArticleQuerySet)`, `with_favorites(user)` | One query with `count(*)` and `exists(...)` sub-selects | Keep one query per page: Django does `annotate(Count, Exists)`, a per-row query would change timing and nothing else. |
| `queryset[offset:offset+limit]` | `limit`/`offset` after rejecting negatives | Django refuses a negative bound with an `AssertionError`, so `limit=-1` is a 500. Port that on purpose. |
| `Model.delete()` override that stamps `deleted_at`, manager that hides deleted rows (fixture patch) | `update ... set deleted_at = clock_timestamp()`, `where deleted_at is null` in reads | Only `Comment.delete()` is soft. A cascade from `Article.delete()` is a hard `DELETE` of every comment row. Test both. |
| `Article.save()` computing `slug` | Recompute in the handler, same `slugify`, same random 8 hex suffix | `save(update_fields=[...])` computes the slug in memory but writes it only when `slug` is listed. A body-only `PUT` can return a slug that is not stored. Copy that. |
| `Tag.objects.get_or_create(name=n)` outside `transaction.atomic()` | One autocommit select, then insert, per tag, before the article insert | Tags survive a failed article insert. A wrapped transaction would roll them back. |
| `IntegrityError` caught, field parsed from the message (`clean_integrity_error`) | Catch SQLSTATE `23xxx`, read `Key (col)=` from `err.detail` | Same answer for `409 {"errors": {"email": ["has already been taken"]}}`. |
| Unique index order | Create `email`'s unique constraint before `username`'s | When both clash, Postgres reports the first unique index it checks. Django's table makes it `email`. |
| `manage.py migrate` | Knex migration that skips tables that exist | The new service can start on a database Django already migrated. `django_migrations` and Django's own tables are not recreated. |

## Calibrated

Postgres 17, Django 5.2.1, Knex 3.1. The schema was dumped from the migrated OLD database with `pg_dump -s` and
compared to [the Knex migration](../../../examples/api-django-express/express/migrations/20260101000000_create_tables.ts).
Differences kept on purpose: `bigserial` ids instead of identity columns, FK constraints not deferrable.
