#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export RWA_UID=$(id -u) RWA_GID=$(id -g)
DC="docker compose -f docker-compose.yml -p rwa"
DATA=$(cd .. && pwd)/data
declare -A PORT=([gin]=18081 [express]=18083 [flask]=18084)
declare -A PATHP=([gin]=/api/tags [express]=/api/tags [flask]=/api/tags)
wait_ready() {
  local n=$1 i
  for i in $(seq 1 55); do
    if curl -fs -m 2 -o /dev/null "http://127.0.0.1:${PORT[$n]}${PATHP[$n]}"; then echo "$n ready"; return 0; fi
    sleep 1
  done
  echo "$n NOT ready" >&2; return 1
}
case "${1:-}" in
  up)
    mkdir -p "$DATA/gin" "$DATA/flask"
    $DC build
    $DC up -d
    for n in gin express flask; do wait_ready $n; done ;;
  reset)
    n=${2:?usage: rig.sh reset gin|express|flask}
    case $n in
      gin|flask)
        $DC stop rwa-$n
        rm -f "$DATA/$n/$n.db" "$DATA/$n/$n.db-wal" "$DATA/$n/$n.db-shm" "$DATA/$n/$n.db-journal"
        $DC up -d --no-build rwa-$n ;;
      express)
        $DC stop rwa-express rwa-pg
        $DC rm -f -s -v rwa-express rwa-pg
        $DC up -d --no-build rwa-pg rwa-express ;;
      *) echo "unknown backend" >&2; exit 2 ;;
    esac
    wait_ready $n ;;
  down) $DC down -v; rm -f "$DATA"/gin/* "$DATA"/flask/* ;;
  clean-images) docker rmi rwa-gin rwa-express rwa-flask ;;
  *) echo "usage: rig.sh up|reset <gin|express|flask>|down|clean-images" >&2; exit 2 ;;
esac
