#!/bin/sh
# usage: sqlq-pg.sh old|new   SQL on stdin -> JSON array of row objects (read-only transaction).
DB=$([ "$1" = old ] && echo bb_old || echo bb_new)
{ echo "BEGIN READ ONLY;"; echo "SELECT coalesce(json_agg(t),'[]'::json) FROM ("; sed "s/;[[:space:]]*\$//"; echo ") t;"; } \
  | docker exec -i "${RWA_RIG_PREFIX:-rwa-bb}-pg" psql -p 15281 -U postgres -d "$DB" -At -q
