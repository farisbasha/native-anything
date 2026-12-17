#!/bin/bash
# stdin: one SQL query. stdout: JSON array of row objects (the API-mode "command" connection).
# usage: sqlq.sh old_db|new_db
set -euo pipefail
q=$(cat)
docker exec -i "${RWA_RIG_PREFIX:-rwanf}-pg" psql -U postgres -d "${1:?db}" -At -c "select coalesce(json_agg(t),'[]'::json) from ($q) t"
