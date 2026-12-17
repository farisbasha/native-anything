#!/bin/bash
# Rig contract for `rwa` API proofs (see docs/api-proofs.md). Commands:
#   fetch                 clone the pinned original and the spec repo into $RIG_DIR, verify the SHAs
#   build-old             docker build the original (Gradle bootJar inside the image)
#   build-new [port-dir]  docker build the port (default: ../port next to this rig); extra `docker build` flags
#                         come from $DOCKER_BUILD_FLAGS (the fresh re-proof passes --pull --no-cache --build-arg RWA_FRESH=1)
#   up                    start both sides (each with its own SQLite file in $RIG_DIR/data/<side>)
#   reset old|new         fresh database, service running and ready
#   restart new           recreate only the port container from the current image with a fresh SQLite file (the original
#                         is untouched) and wait until it answers; used by scripts/api-proof/mutants.mjs
#   logs <dir>            write side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
OLD_IMAGE=rwa-sn-old
NEW_IMAGE=rwa-sn-new
declare -A PORT=([old]=18111 [new]=18112)
DATA="$RIG_DIR/data"

clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
}
wait_ready() {
  local side=$1 i
  for i in $(seq 1 120); do
    if curl -fs -m 2 -o /dev/null "http://127.0.0.1:${PORT[$side]}/tags"; then echo "$side ready"; return 0; fi
    sleep 1
  done
  echo "$side NOT ready" >&2; docker logs --tail 60 "rwa-sn-$side" >&2 || true; return 1
}
stop_side() { docker rm -f -v "rwa-sn-$1" >/dev/null 2>&1 || true; }
wipe_data() { rm -f "$DATA/$1"/dev.db "$DATA/$1"/dev.db-journal "$DATA/$1"/dev.db-wal "$DATA/$1"/dev.db-shm; }
start_side() {
  local side=$1 image=$OLD_IMAGE inner=8080
  [ "$side" = new ] && image=$NEW_IMAGE
  mkdir -p "$DATA/$side"
  # run as the host user so the runner (and sqlq.py) can read the SQLite file
  docker run -d --name "rwa-sn-$side" --user "$(id -u):$(id -g)" -p "127.0.0.1:${PORT[$side]}:$inner" \
    -v "$DATA/$side:/data" "$image" >/dev/null
}
case "${1:-}" in
  fetch)
    mkdir -p "$RIG_DIR"
    clone_at "$OLD_REPO" "$OLD_SHA" "$RIG_DIR/src/old"
    clone_at "$SPEC_REPO" "$SPEC_SHA" "$RIG_DIR/spec"
    # The original serves the API at the root (/users, /articles), the Bruno collection expects /api/...:
    # a copy of the collection with the /api prefix removed is what the config reads.
    rm -rf "$RIG_DIR/bruno"
    cp -R "$RIG_DIR/spec/specs/api/bruno" "$RIG_DIR/bruno"
    find "$RIG_DIR/bruno" -name '*.bru' -exec sed -i.bak 's#{{host}}/api/#{{host}}/#g' {} +
    find "$RIG_DIR/bruno" -name '*.bak' -delete ;;
  build-old) docker build -q -t $OLD_IMAGE -f "$HERE/Dockerfile.old" "$RIG_DIR/src/old" ;;
  build-new) docker build ${DOCKER_BUILD_FLAGS:-} -q -t $NEW_IMAGE -f "$HERE/Dockerfile.new" "${2:-$PAIR_DIR/port}" ;;
  up)
    for s in old new; do stop_side $s; mkdir -p "$DATA/$s"; wipe_data $s; start_side $s; done
    wait_ready old; wait_ready new ;;
  reset)
    s=${2:?usage: rig.sh reset old|new}
    stop_side "$s"; mkdir -p "$DATA/$s"; wipe_data "$s"; start_side "$s"; wait_ready "$s" ;;
  restart)
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    stop_side new; mkdir -p "$DATA/new"; wipe_data new; start_side new; wait_ready new ;;
  logs) for s in old new; do docker logs "rwa-sn-$s" > "${2:?usage: rig.sh logs <dir>}/side-$s.log" 2>&1 || true; done ;;
  down)
    for s in old new; do stop_side $s; done ;;
  *) echo "usage: rig.sh fetch|build-old|build-new|up|reset old|new|restart new|logs <dir>|down" >&2; exit 2 ;;
esac
