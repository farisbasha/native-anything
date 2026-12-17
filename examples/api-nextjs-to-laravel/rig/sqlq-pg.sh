#!/bin/sh
# usage: sqlq-pg.sh <database>   SQL on stdin -> JSON array of row objects (read-only transaction), in the rig's PostgreSQL
{ echo "BEGIN READ ONLY;"; echo "SELECT coalesce(json_agg(t),'[]'::json) FROM ("; sed "s/;[[:space:]]*$//"; echo ") t;"; } | docker exec -i "${RWA_RIG_PREFIX:-rwa-nl}-pg" psql -U postgres -d "$1" -At -q
