#!/bin/bash
# Rig contract for `rwa prove api` (docs/api-proofs.md). Both sides are static sites served by rig/serve.mjs:
#   fetch                 nothing to clone here: build-original.sh clones the pin itself
#   build-old             build the Gatsby original into $RIG_DIR/old (packs/gatsby-to-nextjs/examples/lumen/build-original.sh)
#   build-new [port-dir]  build the image: the port's static export made by the web proof's build-port.sh, and the host
#   restart new           replace the running port by the image just built
#   up                    start both sides: the original at 127.0.0.1:18121 (node on the host), the port at 127.0.0.1:18122
#   reset old|new         nothing to reset (every request is a GET); waits until the side answers
#   logs <dir>            side-old.log and side-new.log
#   down                  stop and remove everything this rig started
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
ROOT=$(cd "$PAIR_DIR/../.." && pwd)
SITE=$ROOT/packs/gatsby-to-nextjs/examples/lumen
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
NEW_IMAGE=${RWA_RIG_NEW_IMAGE:-rwa-gatsby-next}
NEW_NAME=${RWA_RIG_PREFIX:-rwa-gatsby}-new
port_of() { case $1 in old) echo 18121 ;; *) echo 18122 ;; esac; }
wait_ready() {
  local i
  for i in $(seq 1 120); do
    curl -s -m 2 -o /dev/null "http://127.0.0.1:$(port_of "$1")/" && return 0
    sleep 1
  done
  echo "$1 not ready" >&2
  return 1
}
start_new() {
  docker rm -f "$NEW_NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NEW_NAME" --network host -e PORT=18122 "$NEW_IMAGE" >/dev/null
  wait_ready new
}
case "${1:-}" in
  fetch) mkdir -p "$RIG_DIR" ;;
  build-old) [ -f "$RIG_DIR/old/index.html" ] || "$SITE/build-original.sh" "$RIG_DIR/old" ;;
  build-new)
    port_dir=$(cd "${2:-$SITE/port}" && pwd)
    ctx="$RIG_DIR/new-context"
    rm -rf "$ctx" && mkdir -p "$ctx/port"
    (cd "$port_dir" && tar c --exclude=node_modules --exclude=.next --exclude=out --exclude=content .) | tar x -C "$ctx/port"
    cp "$SITE/build-port.sh" "$HERE/serve.mjs" "$ctx/"
    docker build -q -t "$NEW_IMAGE" --build-arg "NODE_IMAGE=$NODE_IMAGE" ${DOCKER_BUILD_FLAGS:-} -f "$HERE/Dockerfile.new" "$ctx" >/dev/null
    ;;
  up)
    mkdir -p "$RIG_DIR"
    [ -f "$RIG_DIR/old.pid" ] && kill "$(cat "$RIG_DIR/old.pid")" 2>/dev/null || true
    nohup node "$HERE/serve.mjs" "$RIG_DIR/old" 18121 > "$RIG_DIR/side-old.log" 2>&1 &
    echo $! > "$RIG_DIR/old.pid"
    wait_ready old && start_new
    ;;
  reset) wait_ready "${2:?old|new}" ;;
  restart)
    [ "${2:-}" = new ] || { echo "restart new only" >&2; exit 2; }
    start_new
    ;;
  logs)
    mkdir -p "${2:?dir}"
    cp "$RIG_DIR/side-old.log" "$2/side-old.log" 2>/dev/null || true
    docker logs "$NEW_NAME" > "$2/side-new.log" 2>&1 || true
    ;;
  down)
    docker rm -f "$NEW_NAME" >/dev/null 2>&1 || true
    [ -f "$RIG_DIR/old.pid" ] && kill "$(cat "$RIG_DIR/old.pid")" 2>/dev/null || true
    rm -f "$RIG_DIR/old.pid"
    ;;
  *) sed -n '2,10p' "$0" >&2; exit 2 ;;
esac
