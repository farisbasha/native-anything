#!/bin/bash
# Rig contract for `rwa prove api` (docs/api-proofs.md). Commands:
#   fetch                 nothing to clone: the original's inputs are fetched and hash-checked by site.sh build (pins.env)
#   build-old             build the WordPress original into $RIG_DIR/site (pinned images, theme, importer and content)
#   build-new [port-dir]  prepare the port (export of a fresh original, the pinned theme and WordPress files) and build its image;
#                         the prepared files are kept in $RIG_DIR/prepared and reused by later builds (a seeded defect changes code only)
#   restart new           replace the running port by the image just built
#   up                    start both sides: WordPress at 127.0.0.1:18110, the port at 127.0.0.1:18111 (host network)
#   reset old|new         nothing to reset (every request is a GET); waits until the side answers
#   logs <dir>            side-old.log and side-new.log
#   down                  stop and remove everything this rig started
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
ROOT=$(cd "$PAIR_DIR/../.." && pwd)
SITE=$ROOT/packs/wordpress-to-nextjs/examples/theme-unit-test
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
NEW_IMAGE=rwa-wp-next
NEW_NAME=rwa-wp-next
ORIGIN=$(. "$SITE/pins.env" && echo "$ORIGIN")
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
case "${1:-}" in
  fetch) mkdir -p "$RIG_DIR" ;;
  build-old) [ -f "$RIG_DIR/site/db.sql" ] || "$SITE/site.sh" build "$RIG_DIR/site" ;;
  build-new)
    port_dir=$(cd "${2:-$SITE/port}" && pwd)
    if [ -d "$RIG_DIR/prepared/content" ]; then
      rm -rf "$port_dir/content" "$port_dir/public/wp-content" "$port_dir/public/wp-includes"
      mkdir -p "$port_dir/public"
      cp -R "$RIG_DIR/prepared/content" "$port_dir/content"
      cp -R "$RIG_DIR/prepared/wp-content" "$RIG_DIR/prepared/wp-includes" "$port_dir/public/"
    else
      "$SITE/prepare-port.sh" "$port_dir" ${PREPARED_SITE:-}
      mkdir -p "$RIG_DIR/prepared"
      cp -R "$port_dir/content" "$RIG_DIR/prepared/content"
      cp -R "$port_dir/public/wp-content" "$port_dir/public/wp-includes" "$RIG_DIR/prepared/"
    fi
    docker build -q -t "$NEW_IMAGE" --build-arg "NODE_IMAGE=$NODE_IMAGE" --build-arg "SITE_URL=$ORIGIN" ${DOCKER_BUILD_FLAGS:-} \
      -f "$HERE/Dockerfile.new" "$port_dir" >/dev/null
    ;;
  up)
    "$SITE/site.sh" start "$RIG_DIR/site"
    docker rm -f "$NEW_NAME" >/dev/null 2>&1 || true
    docker run -d --name "$NEW_NAME" --network host -e PORT=18111 "$NEW_IMAGE" >/dev/null
    wait_ready old && wait_ready new
    ;;
  reset) wait_ready "${2:?old|new}" ;;
  restart)
    [ "${2:-}" = new ] || { echo "restart new only" >&2; exit 2; }
    docker rm -f "$NEW_NAME" >/dev/null 2>&1 || true
    docker run -d --name "$NEW_NAME" --network host -e PORT=18111 "$NEW_IMAGE" >/dev/null
    wait_ready new
    ;;
  logs)
    mkdir -p "${2:?dir}"
    docker logs rwa-wp-web > "$2/side-old.log" 2>&1 || true
    docker logs "$NEW_NAME" > "$2/side-new.log" 2>&1 || true
    ;;
  down)
    docker rm -f "$NEW_NAME" >/dev/null 2>&1 || true
    "$SITE/site.sh" down
    ;;
  *) sed -n '2,10p' "$0" >&2; exit 2 ;;
esac
