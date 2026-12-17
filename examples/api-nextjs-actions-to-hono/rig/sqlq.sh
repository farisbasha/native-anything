#!/bin/bash
# stdin: one query. stdout: JSON array of row objects (the API-mode "command" connection).
# usage: sqlq.sh old_db|new_db
# SQL goes to the side's PostgreSQL. The sentinel query `select 'rwa:uploads'` lists the files under the side's upload folder instead
# (path with the uuid file name masked, size, sha256): upload bytes are not in the database.
set -euo pipefail
P=${RWA_RIG_PREFIX:-rwath}
q=$(cat)
side=${1:?db}
case "$q" in "select 'rwa:uploads'"*)
  docker exec "$P-${side%_db}" sh -c 'cd /app/upload 2>/dev/null && find . -type f | while IFS= read -r f; do printf "%s\t%s\t%s\n" "${f#./}" "$(stat -c %s "$f")" "$(sha256sum "$f" | cut -d" " -f1)"; done || true' \
    | sed -E 's/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/<uuid>/g' | LC_ALL=C sort \
    | jq -R -s 'split("\n") | map(select(length>0) | split("\t") | {path: .[0], size: (.[1]|tonumber), sha256: .[2]})'
  exit 0
  ;;
esac
docker exec -i "$P-pg" psql -U postgres -d "$side" -At -c "select coalesce(json_agg(t),'[]'::json) from ($q) t"
