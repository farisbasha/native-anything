#!/bin/bash
# Rig contract for `rwa` API proofs (see docs/api-proofs.md). Commands:
#   fetch                 clone the pinned original (and the spec repo) into $RIG_DIR/src, verify the SHAs
#   build-old             docker build the original
#   build-new [port-dir]  docker build the port (default: ../port next to this rig); extra `docker build` flags
#                         come from $DOCKER_BUILD_FLAGS (the fresh re-proof passes --pull --no-cache --build-arg RWA_FRESH=1)
#   up                    start both sides (each with its own SQLite file in $RIG_DIR/data/<side>)
#   restart new           recreate ONLY the port from its current image with a fresh SQLite file (the original keeps running);
#                         the seeded-defect runner calls it after build-new
#   reset old|new         fresh database, service running and ready
#   logs <dir>            write side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
NET=rwa-ff-net
OLD_IMAGE=rwa-ff-old
NEW_IMAGE=rwa-ff-new
DATA="$RIG_DIR/data"
declare -A PORT=([old]=18101 [new]=18102)
declare -A DBFILE=([old]=flask.db [new]=fastapi.db)

clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
}
wait_ready() {
  local side=$1 i
  for i in $(seq 1 90); do
    if curl -fs -m 2 -o /dev/null "http://127.0.0.1:${PORT[$side]}/api/tags"; then echo "$side ready"; return 0; fi
    sleep 1
  done
  echo "$side NOT ready" >&2; docker logs --tail 40 "rwa-ff-$side" >&2 || true; return 1
}
start_app() {
  local side=$1 image=$OLD_IMAGE
  [ "$side" = new ] && image=$NEW_IMAGE
  mkdir -p "$DATA/$side"
  docker run -d --name "rwa-ff-$side" --network $NET -p "127.0.0.1:${PORT[$side]}:8080" \
    --user "$(id -u):$(id -g)" -v "$DATA/$side:/data" \
    -e "DATABASE_URL=sqlite:////data/${DBFILE[$side]}" -e CONDUIT_SECRET=rwa-ff-secret "$image" >/dev/null
}
stop_side() {
  docker rm -f -v "rwa-ff-$1" >/dev/null 2>&1 || true
  rm -f "$DATA/$1/${DBFILE[$1]}" "$DATA/$1/${DBFILE[$1]}-wal" "$DATA/$1/${DBFILE[$1]}-shm" "$DATA/$1/${DBFILE[$1]}-journal"
}
case "${1:-}" in
  fetch)
    mkdir -p "$RIG_DIR/src"
    clone_at "$OLD_REPO" "$OLD_SHA" "$RIG_DIR/src/old"
    clone_at "$SPEC_REPO" "$SPEC_SHA" "$RIG_DIR/spec" ;;
  build-old)
    cp "$HERE/requirements.old.txt" "$RIG_DIR/src/old/.rwa-requirements.txt"
    docker build -q -t $OLD_IMAGE -f "$HERE/Dockerfile.old" "$RIG_DIR/src/old" ;;
  build-new) docker build ${DOCKER_BUILD_FLAGS:-} -q -t $NEW_IMAGE -f "$HERE/Dockerfile.new" "${2:-$PAIR_DIR/port}" ;;
  up)
    docker network inspect $NET >/dev/null 2>&1 || docker network create $NET >/dev/null
    mkdir -p "$DATA/old" "$DATA/new"
    for s in old new; do stop_side $s; start_app $s; done
    wait_ready old; wait_ready new ;;
  restart)
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    docker network inspect $NET >/dev/null 2>&1 || docker network create $NET >/dev/null
    stop_side new; start_app new; wait_ready new ;;
  reset)
    s=${2:?usage: rig.sh reset old|new}
    docker network inspect $NET >/dev/null 2>&1 || docker network create $NET >/dev/null
    stop_side "$s"; start_app "$s"; wait_ready "$s" ;;
  logs) for s in old new; do docker logs "rwa-ff-$s" > "${2:?usage: rig.sh logs <dir>}/side-$s.log" 2>&1 || true; done ;;
  down)
    for s in old new; do stop_side $s; done
    docker network rm $NET >/dev/null 2>&1 || true ;;
  *) echo "usage: rig.sh fetch|build-old|build-new|up|restart new|reset old|new|logs <dir>|down" >&2; exit 2 ;;
esac
