#!/bin/bash
# Rig contract for `rwa` API proofs (see docs/api-proofs.md). Commands:
#   fetch                 clone the pinned original into $RIG_DIR/src/old and verify the SHA
#   build-old             docker build the original (Mono msbuild inside the image, rig/Dockerfile.old)
#   build-new [port-dir]  docker build the port (default: ../port); extra `docker build` flags from $DOCKER_BUILD_FLAGS
#   up                    SQL Server, the seed snapshot (once), the proxy, both sides
#   reset old|new         this side's database back to the snapshot, the side restarted and ready
#   restart new           the port again from the image build-new made, on the snapshot (seeded-defect runs)
#   logs <dir>            write side-old.log, side-new.log, side-proxy.log and side-sql.log into <dir>
#   down                  stop and remove everything this rig started
# One SQL Server 2022 (Linux) holds one database per side, each restored from one snapshot that the original's own
# seed made once per `up` (rig/old/dbtool.cs), so both sides and every run start from the same rows.
# Why a proxy: Web API writes the request URI into its 404 answers ("No HTTP resource was found that matches the request
# URI 'http://...'"). Both sides listen on port 80 of their own container and the proxy passes `Host: homecinema.test`
# to both, as one domain name would in production, so both write the same URI without a normaliser.
# Both sides run under one frozen clock (libfaketime, as the Symfony and CodeIgniter rigs): DateTime.Now is written
# into rentals and answers, and Json.NET drops a fraction's trailing zeros, so a running clock changes a timestamp's shape.
# RWA_RIG_AA=1 runs the original on the `new` side too: the A/A check of the corpus (aa.api.json).
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
PREFIX=${RWA_RIG_PREFIX:-rwa-wa}
OLD_IMAGE=${RWA_RIG_OLD_IMAGE:-rwa-wa-old}
NEW_IMAGE=${RWA_RIG_NEW_IMAGE:-rwa-wa-new}
NET=$PREFIX-net
declare -A PORT=([old]=${RWA_RIG_PORT_OLD:-18421} [new]=${RWA_RIG_PORT_NEW:-18422})
SQL_IMAGE=mcr.microsoft.com/mssql/server:2022-CU27-ubuntu-22.04@sha256:190696778dca17a0862a3a5680068357cdd09dd0ced185b2ed918e4a0226695a
PROXY_IMAGE=mirror.gcr.io/library/nginx:1.27-alpine@sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10
SA_PASSWORD=Rwa-proof-2026!
FROZEN="2026-06-01 12:00:00"
FAKETIME_LIB=/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1
SNAPSHOT=/var/opt/mssql/data/rwa-seed.bak

conn() { echo "Data Source=$PREFIX-sql;Initial Catalog=$1;User ID=sa;Password=$SA_PASSWORD;MultipleActiveResultSets=true;Encrypt=false"; }
sql() { # db, T-SQL: run inside the SQL Server container
  docker exec "$PREFIX-sql" /opt/mssql-tools18/bin/sqlcmd -C -b -S localhost -U sa -P "$SA_PASSWORD" -d "$1" -Q "$2" >/dev/null
}
CLOCK=(-e "FAKETIME=$FROZEN" -e FAKETIME_DONT_RESET=1 -e FAKETIME_DONT_FAKE_MONOTONIC=1 -e DONT_FAKE_MONOTONIC=1)
clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
}
start_sql() {
  docker network inspect "$NET" >/dev/null 2>&1 || docker network create "$NET" >/dev/null
  if ! docker inspect "$PREFIX-sql" >/dev/null 2>&1; then
    docker run -d --name "$PREFIX-sql" --network "$NET" -e ACCEPT_EULA=Y -e "MSSQL_SA_PASSWORD=$SA_PASSWORD" \
      -e MSSQL_PID=Developer "$SQL_IMAGE" >/dev/null
  fi
  local i
  for i in $(seq 1 90); do sql master "select 1" 2>/dev/null && return 0; sleep 2; done
  echo "SQL Server NOT ready" >&2; docker logs --tail 40 "$PREFIX-sql" >&2 || true; return 1
}
seed_once() { # the original's own seed, under the frozen clock, into HomeCinema; then the snapshot
  docker exec "$PREFIX-sql" test -f "$SNAPSHOT" && return 0
  docker run --rm --network "$NET" -e "HC_CONN=$(conn HomeCinema)" "${CLOCK[@]}" -e LD_PRELOAD=$FAKETIME_LIB "$OLD_IMAGE" \
    mono bin/dbtool.exe seed bin/HomeCinema.Data.dll "$(conn HomeCinema)"
  sql master "BACKUP DATABASE [HomeCinema] TO DISK = N'$SNAPSHOT' WITH INIT, FORMAT"
}
restore_db() { # side
  local db="HomeCinema_$1"
  sql master "IF DB_ID(N'$db') IS NOT NULL ALTER DATABASE [$db] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    RESTORE DATABASE [$db] FROM DISK = N'$SNAPSHOT' WITH REPLACE,
      MOVE N'HomeCinema' TO N'/var/opt/mssql/data/$db.mdf', MOVE N'HomeCinema_log' TO N'/var/opt/mssql/data/${db}_log.ldf';
    ALTER DATABASE [$db] SET MULTI_USER"
}
start_proxy() {
  docker inspect "$PREFIX-proxy" >/dev/null 2>&1 && return 0
  local c="$RIG_DIR/proxy.conf" s
  mkdir -p "$RIG_DIR"; : > "$c"
  for s in old new; do
    # the resolver makes nginx look the side up on every request: a side restarted by `reset` gets a new address
    cat >> "$c" <<NGINX
server {
  listen ${PORT[$s]};
  resolver 127.0.0.11 valid=1s ipv6=off;
  client_max_body_size 8m;
  location / {
    set \$side http://$PREFIX-$s:80;
    proxy_pass \$side;
    proxy_set_header Host homecinema.test;
    proxy_http_version 1.1;
    proxy_buffering off;
  }
}
NGINX
  done
  docker run -d --name "$PREFIX-proxy" --network "$NET" -p "127.0.0.1:${PORT[old]}:${PORT[old]}" \
    -p "127.0.0.1:${PORT[new]}:${PORT[new]}" -v "$c:/etc/nginx/conf.d/default.conf:ro" "$PROXY_IMAGE" >/dev/null
}
stop_side() { docker rm -f -v "$PREFIX-$1" >/dev/null 2>&1 || true; }
start_side() {
  local side=$1 image=$NEW_IMAGE
  if [ "$side" = old ] || [ "${RWA_RIG_AA:-}" = 1 ]; then image=$OLD_IMAGE; fi
  docker run -d --name "$PREFIX-$side" --network "$NET" -e "HC_CONN=$(conn "HomeCinema_$side")" \
    -e "ConnectionStrings__HomeCinema=$(conn "HomeCinema_$side")" "${CLOCK[@]}" -e RWA_FAKETIME_LIB=$FAKETIME_LIB "$image" >/dev/null
}
wait_ready() {
  local side=$1 i
  for i in $(seq 1 180); do
    if curl -fs -m 30 -o /dev/null "http://127.0.0.1:${PORT[$side]}/api/genres"; then echo "$side ready"; return 0; fi
    sleep 1
  done
  echo "$side NOT ready" >&2; docker logs --tail 60 "$PREFIX-$side" >&2 || true; return 1
}
fresh_side() { stop_side "$1"; restore_db "$1"; start_side "$1"; wait_ready "$1"; }

case "${1:-}" in
  fetch)
    mkdir -p "$RIG_DIR"
    clone_at "$OLD_REPO" "$OLD_SHA" "$RIG_DIR/src/old" ;;
  build-old)
    ctx="$RIG_DIR/ctx-old"
    rm -rf "$ctx" && mkdir -p "$ctx"
    cp -R "$RIG_DIR/src/old" "$ctx/src" && rm -rf "$ctx/src/.git"
    cp -R "$HERE/old" "$ctx/tools"
    docker build -q -t "$OLD_IMAGE" -f "$HERE/Dockerfile.old" "$ctx" >/dev/null
    rm -rf "$ctx" ;;
  build-new)
    # shellcheck disable=SC2086
    docker buildx build ${DOCKER_BUILD_FLAGS:-} --load --progress=plain -t "$NEW_IMAGE" -f "$HERE/Dockerfile.new" "${2:-$PAIR_DIR/port}" ;;
  up)
    start_sql; seed_once; start_proxy
    for s in old new; do fresh_side $s; done ;;
  reset)
    s=${2:?usage: rig.sh reset old|new}
    start_sql; seed_once; start_proxy; fresh_side "$s" ;;
  restart)
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    start_sql; seed_once; start_proxy; fresh_side new ;;
  logs)
    out=${2:?usage: rig.sh logs <dir>}; mkdir -p "$out"
    for s in old new proxy sql; do docker logs "$PREFIX-$s" > "$out/side-$s.log" 2>&1 || true; done ;;
  down)
    for s in old new proxy sql; do docker rm -f -v "$PREFIX-$s" >/dev/null 2>&1 || true; done
    docker network rm "$NET" >/dev/null 2>&1 || true ;;
  *) echo "usage: rig.sh fetch|build-old|build-new|up|reset old|new|restart new|logs <dir>|down" >&2; exit 2 ;;
esac
