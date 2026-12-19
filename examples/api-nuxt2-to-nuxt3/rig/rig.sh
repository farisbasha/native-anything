#!/bin/bash
# Rig contract for `rwa` API proofs (docs/api-proofs.md), for "Nuxt Hacker News, Nuxt 2 vs its Nuxt 3 port". Linux + Docker.
# The web proof of the same pair uses it too (packs/nuxt2-to-nuxt3/examples/hackernews/*.sh).
#   fetch                 clone the pinned original (pins.env) into $RIG_DIR/src/old and check the SHA
#   build-old             docker build the original (rig/Dockerfile.old: one line changes, the upstream address)
#   build-new [port-dir]  docker build the port (default: ../port next to this rig)
#   up                    network, the upstream mock, both sides
#   up-side old|new       the mock and one side only (the web proof captures one side at a time)
#   restart new           restart ONLY the port from its current image (the seeded-defect runner)
#   reset old|new         nothing is written by either side: waits until the side answers
#   logs <dir>            side-old.log, side-new.log and mock.log into <dir>
#   down                  stop and remove everything this rig started
# Env overrides: RWA_RIG_PREFIX (container names), RWA_RIG_PORT_OLD / RWA_RIG_PORT_NEW (host ports; the config's baseUrls read the
# same variables), RWA_RIG_OLD_IMAGE / RWA_RIG_NEW_IMAGE, RWA_NOW (the servers' fixed clock, rig/clock.cjs).
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
P=${RWA_RIG_PREFIX:-rwa-n23}
NET=$P-net
OLD_IMAGE=${RWA_RIG_OLD_IMAGE:-rwa-n23-old}
NEW_IMAGE=${RWA_RIG_NEW_IMAGE:-rwa-n23-new}
MOCK=$P-mock
NODE_IMAGE=mirror.gcr.io/library/node:22-slim
port_of() { case $1 in old) echo "${RWA_RIG_PORT_OLD:-18431}" ;; *) echo "${RWA_RIG_PORT_NEW:-18432}" ;; esac; }
# Both sides listen on 3000 inside their container and get the same clock: rig/clock.cjs fixes Date to RWA_NOW, the instant the
# flow's page clock starts from, so the time both render on the server ("3 hours ago") is the one the browser computes.
ENVS=(-e TZ=UTC -e "RWA_NOW=${RWA_NOW:-2026-03-02T12:00:00Z}" -e "NODE_OPTIONS=--require /rig/clock.cjs"
  -v "$HERE/clock.cjs:/rig/clock.cjs:ro")

clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
  [ -z "$(git -C "$3" status --porcelain)" ] || { echo "the original's checkout is not clean" >&2; exit 1; }
}
wait_ready() {
  local side=$1 i
  for i in $(seq 1 ${READY_SECONDS:-180}); do
    if [ "$(curl -s -m 5 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$(port_of "$side")/api/hn/news?page=1")" = 200 ]; then echo "$side ready"; return 0; fi
    docker inspect -f '{{.State.Running}}' "$P-$side" 2>/dev/null | grep -q true || break
    sleep 1
  done
  echo "$side NOT ready" >&2; docker logs --tail 80 "$P-$side" >&2 || true; return 1
}
start_net() {
  docker network inspect $NET >/dev/null 2>&1 || docker network create $NET >/dev/null
  if ! docker inspect $MOCK >/dev/null 2>&1; then
    docker run -d --name $MOCK --network $NET --network-alias hn-mock -v "$HERE/mock:/mock:ro" $NODE_IMAGE node /mock/server.mjs 18421 >/dev/null
  fi
}
start_side() {
  local side=$1 image
  [ "$side" = old ] && image=$OLD_IMAGE || image=$NEW_IMAGE
  docker rm -f "$P-$side" >/dev/null 2>&1 || true
  docker run -d --name "$P-$side" --network $NET -p "127.0.0.1:$(port_of "$side"):3000" "${ENVS[@]}" "$image" >/dev/null
}
case "${1:-}" in
  fetch)
    mkdir -p "$RIG_DIR/src"
    clone_at "$OLD_REPO" "$OLD_SHA" "$RIG_DIR/src/old" ;;
  build-old) mkdir -p "$RIG_DIR"; docker build ${DOCKER_BUILD_FLAGS:-} --progress=plain -t $OLD_IMAGE -f "$HERE/Dockerfile.old" "$RIG_DIR/src/old" >"$RIG_DIR/build-old.log" 2>&1 || { tail -80 "$RIG_DIR/build-old.log" >&2; exit 1; } ;;
  build-new)
    mkdir -p "$RIG_DIR"
    docker build ${DOCKER_BUILD_FLAGS:-} --progress=plain --build-arg "FRESH=${RWA_FRESH:-0}" -t $NEW_IMAGE -f "$HERE/Dockerfile.new" "${2:-$PAIR_DIR/port}" >"$RIG_DIR/build-new.log" 2>&1 || { tail -80 "$RIG_DIR/build-new.log" >&2; exit 1; } ;;
  up)
    start_net
    start_side old; start_side new
    wait_ready old; wait_ready new ;;
  up-side)
    side=${2:?usage: rig.sh up-side old|new}
    start_net; start_side "$side"; wait_ready "$side" ;;
  restart)
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    start_net; start_side new; wait_ready new ;;
  reset)
    side=${2:?usage: rig.sh reset old|new}
    wait_ready "$side" ;;
  logs)
    for s in old new; do docker logs "$P-$s" > "${2:?usage: rig.sh logs <dir>}/side-$s.log" 2>&1 || true; done
    docker logs $MOCK > "$2/mock.log" 2>&1 || true ;;
  down)
    docker rm -f -v "$P-old" "$P-new" $MOCK >/dev/null 2>&1 || true
    docker network rm $NET >/dev/null 2>&1 || true ;;
  *) echo "usage: rig.sh fetch|build-old|build-new [dir]|up|up-side old|new|restart new|reset old|new|logs <dir>|down" >&2; exit 2 ;;
esac
