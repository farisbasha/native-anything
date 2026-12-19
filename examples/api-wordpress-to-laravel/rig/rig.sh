#!/bin/bash
# Rig contract for `rwa prove api` (docs/api-proofs.md). Commands:
#   fetch                 nothing to clone: the original's inputs are fetched and hash-checked by site.sh build (pins.env)
#   build-old             build the WordPress original into $RIG_DIR/site (wordpress-to-nextjs's site.sh, pinned)
#   build-new [port-dir]  the web proof's build-port.sh: the export of a fresh original, the pinned theme and WordPress files, and
#                         the port's image; the prepared files are kept in $RIG_DIR/prepared and reused (a seeded defect changes code only)
#   restart new           replace the running port by the image just built
#   up                    start both sides: WordPress at 127.0.0.1:18110, the port at 127.0.0.1:18111
#   reset old|new         nothing to reset (every request is a GET); waits until the side answers
#   logs <dir>            side-old.log and side-new.log
#   down                  stop and remove everything this rig started
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
ROOT=$(cd "$PAIR_DIR/../.." && pwd)
NX=$ROOT/packs/wordpress-to-nextjs/examples/theme-unit-test
WEB=$ROOT/packs/wordpress-to-laravel/examples/theme-unit-test
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
NEW_IMAGE=rwa-wp-laravel
NEW_NAME=rwa-wp-laravel-api
port_of() { case $1 in old) echo 18110 ;; *) echo 18111 ;; esac; }
wait_ready() {
  local i
  for i in $(seq 1 180); do
    curl -s -m 2 -o /dev/null "http://127.0.0.1:$(port_of "$1")/" && return 0
    sleep 1
  done
  echo "$1 not ready" >&2
  return 1
}
run_new() {
  docker rm -f "$NEW_NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NEW_NAME" -p "127.0.0.1:18111:80" "$NEW_IMAGE" >/dev/null
}
case "${1:-}" in
  fetch) mkdir -p "$RIG_DIR" ;;
  build-old) [ -f "$RIG_DIR/site/db.sql" ] || "$NX/site.sh" build "$RIG_DIR/site" ;;
  build-new)
    mkdir -p "$RIG_DIR"
    RWA_PORT_IMAGE=$NEW_IMAGE RWA_PREPARED=$RIG_DIR/prepared RWA_SKIP_SAVE=1 "$WEB/build-port.sh" "${2:-$WEB/port}" "$RIG_DIR/dist"
    ;;
  up)
    "$NX/site.sh" start "$RIG_DIR/site"
    run_new
    wait_ready old && wait_ready new
    ;;
  reset) wait_ready "${2:?old|new}" ;;
  restart)
    [ "${2:-}" = new ] || { echo "restart new only" >&2; exit 2; }
    run_new
    wait_ready new
    ;;
  logs)
    mkdir -p "${2:?dir}"
    docker logs rwa-wp-web > "$2/side-old.log" 2>&1 || true
    docker logs "$NEW_NAME" > "$2/side-new.log" 2>&1 || true
    ;;
  down)
    docker rm -f "$NEW_NAME" >/dev/null 2>&1 || true
    "$NX/site.sh" down
    ;;
  *) sed -n '2,10p' "$0" >&2; exit 2 ;;
esac
