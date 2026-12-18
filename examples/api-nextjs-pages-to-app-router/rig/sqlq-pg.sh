#!/bin/sh
# usage: sqlq-pg.sh <postgres-container> <database>   SQL on stdin -> JSON array of row objects (read-only transaction)
{ echo "BEGIN READ ONLY;"; echo "SELECT coalesce(json_agg(t),'[]'::json) FROM ("; sed "s/;[[:space:]]*$//"; echo ") t;"; } | docker exec -i "$1" psql -U postgres -d "$2" -At -q
