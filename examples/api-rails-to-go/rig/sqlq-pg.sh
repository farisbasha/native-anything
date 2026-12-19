#!/bin/sh
# usage: sqlq-pg.sh <database>   SQL on stdin -> JSON array of row objects (read-only transaction).
{ echo "BEGIN READ ONLY;"; echo "SELECT coalesce(json_agg(t),'[]'::json) FROM ("; sed "s/;[[:space:]]*\$//"; echo ") t;"; } \
  | docker exec -i rwa-rg-pg psql -p 15321 -U postgres -d "${1:?database}" -At -q
