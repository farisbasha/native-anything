#!/bin/sh
# SQL on stdin -> JSON array of row objects (read-only transaction). Postgres (express).
{ echo "BEGIN READ ONLY;"; echo "SELECT coalesce(json_agg(t),'[]'::json) FROM ("; sed "s/;[[:space:]]*$//"; echo ") t;"; } | docker exec -i rwa-pg psql -U postgres -d tony -At -q
