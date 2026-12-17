#!/bin/bash
# Rig contract for `rwa` API proofs (see docs/api-proofs.md). Commands:
#   fetch                 clone the pinned original (and the spec repo) into $RIG_DIR/src, verify the SHAs
#   build-old             docker build the original
#   build-new [port-dir]  docker build the port (default: ../port next to this rig); extra `docker build` flags
#                         come from $DOCKER_BUILD_FLAGS (the fresh re-proof passes --pull --no-cache --build-arg RWA_FRESH=1)
#   up                    start both sides (each with its own database)
#   reset old|new         fresh database, service running and ready
#   restart new           recreate only the new side (container + its own database) from the current image and wait
#                         until ready; the old side is left untouched (used after `build-new` by the seeded-defect run)
#   logs <dir>            write side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
NET=rwa-ef-net
OLD_IMAGE=rwa-ef-old
NEW_IMAGE=rwa-ef-new
# a function, not `declare -A`: stock macOS bash 3.2 has no associative arrays
port_of() { case $1 in old) echo 18091 ;; *) echo 18092 ;; esac; }

clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
}
wait_ready() {
  local side=$1 i
  for i in $(seq 1 90); do
    if curl -fs -m 2 -o /dev/null "http://127.0.0.1:$(port_of "$side")/api/tags"; then echo "$side ready"; return 0; fi
    sleep 1
  done
  echo "$side NOT ready" >&2; docker logs --tail 40 "rwa-ef-$side" >&2 || true; return 1
}
start_pg() {
  local side=$1
  docker run -d --name "rwa-ef-pg-$side" --network $NET --tmpfs /var/lib/postgresql/data \
    -e POSTGRES_PASSWORD=rwa-pg-pass -e POSTGRES_DB=tony \
    --health-cmd "pg_isready -U postgres -d tony" --health-interval 2s --health-retries 30 postgres:17-alpine >/dev/null
  local i
  for i in $(seq 1 60); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' "rwa-ef-pg-$side")" = healthy ] && return 0
    sleep 1
  done
  echo "postgres ($side) not healthy" >&2; return 1
}
start_app() {
  local side=$1 image=$OLD_IMAGE
  [ "$side" = new ] && image=$NEW_IMAGE
  docker run -d --name "rwa-ef-$side" --network $NET -p "127.0.0.1:$(port_of "$side"):3001" \
    -e DEV_DB_USERNAME=postgres -e DEV_DB_PASSWORD=rwa-pg-pass -e DEV_DB_NAME=tony -e "DEV_DB_HOSTNAME=rwa-ef-pg-$side" \
    -e DEV_DB_DIALECT=postgres -e JWT_KEY=rwa-jwt-key -e PORT=3001 "$image" >/dev/null
}
stop_side() {
  docker rm -f -v "rwa-ef-$1" "rwa-ef-pg-$1" >/dev/null 2>&1 || true
}
case "${1:-}" in
  fetch)
    mkdir -p "$RIG_DIR/src"
    clone_at "$OLD_REPO" "$OLD_SHA" "$RIG_DIR/src/old"
    clone_at "$SPEC_REPO" "$SPEC_SHA" "$RIG_DIR/spec" ;;
  build-old) docker build -q -t $OLD_IMAGE -f "$HERE/Dockerfile.old" "$RIG_DIR/src/old/backend" ;;
  build-new) docker build ${DOCKER_BUILD_FLAGS:-} -q -t $NEW_IMAGE -f "$HERE/Dockerfile.new" "${2:-$PAIR_DIR/port}" ;;
  up)
    docker network inspect $NET >/dev/null 2>&1 || docker network create $NET >/dev/null
    for s in old new; do stop_side $s; start_pg $s; start_app $s; done
    wait_ready old; wait_ready new ;;
  reset)
    s=${2:?usage: rig.sh reset old|new}
    stop_side "$s"; start_pg "$s"; start_app "$s"; wait_ready "$s" ;;
  restart)
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    stop_side new; start_pg new; start_app new; wait_ready new ;;
  logs) for s in old new; do docker logs "rwa-ef-$s" > "${2:?usage: rig.sh logs <dir>}/side-$s.log" 2>&1 || true; done ;;
  down)
    for s in old new; do stop_side $s; done
    docker network rm $NET >/dev/null 2>&1 || true ;;
  *) echo "usage: rig.sh fetch|build-old|build-new|up|reset old|new|restart new|logs <dir>|down" >&2; exit 2 ;;
esac
