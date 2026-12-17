select tablename as "table", indexname as "index", indexdef from pg_indexes where schemaname = 'public' and tablename not in ('django_migrations', 'alembic_version')
