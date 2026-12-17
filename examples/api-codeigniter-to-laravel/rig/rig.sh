#!/bin/bash
# Rig contract for `rwa` API proofs (see docs/api-proofs.md). Commands:
#   fetch                 clone the pinned original into $RIG_DIR/orig-src and verify the SHA
#   build-old             build the original (the web proof's build-original.sh: setup and seed included) as the image rwa-ci3-old
#   build-new [port-dir]  build the Laravel port (default: ../port) as rwa-ci3-new; extra flags from $DOCKER_BUILD_FLAGS
#   up                    nothing to start: each side brings its own database
#   reset old|new         stop this side, start its database from the seed, start the application, wait until it answers
#   restart new           restart the port from its last image on a fresh database (seeded-defect runs)
#   logs <dir>            write side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
# Each side: one MariaDB container (127.0.0.1:18151 old, 18153 new, clock frozen) and the application (18150 old, 18152 new).
# Both write links from IP_URL, the same on both sides (http://invoicing.test), so no proxy is needed: the application never
# reads the Host header (checked: no HTTP_HOST or SERVER_NAME in application/).
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
REPO_ROOT=$(cd "$PAIR_DIR/../.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
WEB_DIR=$REPO_ROOT/packs/codeigniter-to-laravel/examples/invoicing
OLD_IMAGE=${RWA_RIG_OLD_IMAGE:-rwa-ci3-old}
NEW_IMAGE=${RWA_RIG_NEW_IMAGE:-rwa-ci3-new}
PREFIX=${RWA_RIG_PREFIX:-rwa-ci3}
URL=http://invoicing.test
port_of() { case $1 in old) echo 18150 ;; *) echo 18152 ;; esac; }
db_port_of() { case $1 in old) echo 18151 ;; *) echo 18153 ;; esac; }
mkdir -p "$RIG_DIR"

php_image() { RWA_PHP_IMAGE=${RWA_PHP_IMAGE:-rwa-ci3-php} "$WEB_DIR/php/image.sh"; }
wait_ready() {
  local i
  for i in $(seq 1 120); do
    if curl -s -m 2 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$(port_of "$1")/index.php/sessions/login" | grep -q 200; then return 0; fi
    sleep 0.5
  done
  echo "$1 NOT ready" >&2
  docker logs --tail 60 "$PREFIX-$1" >&2 || true
  return 1
}
stop_app() { docker rm -f "$PREFIX-$1" >/dev/null 2>&1 || true; }
stop_side() { stop_app "$1"; "$WEB_DIR/db.sh" stop "$PREFIX-$1-db"; }
stop_all() { stop_side old; stop_side new; }
# A reset keeps the side's database server when it runs and only recreates the database `ip` from /seed.sql inside it (an empty
# file for the port, which builds its own schema): a second, not the ten of a new server. The first reset starts the server.
db_fresh() { # side seed-file
  local db="$PREFIX-$1-db"
  if [ "$(docker inspect -f '{{.State.Running}}' "$db" 2>/dev/null)" != true ]; then
    "$WEB_DIR/db.sh" start "$db" "$(db_port_of "$1")"
  fi
  docker cp "$2" "$db:/seed.sql" >/dev/null
  docker exec "$db" sh -c 'mariadb -uroot -proot -e "DROP DATABASE IF EXISTS ip; CREATE DATABASE ip; GRANT ALL ON ip.* TO ip@\"%\"" && mariadb -uroot -proot ip < /seed.sql'
}

start_original() { # side: the original on that side's address (RWA_RIG_AA=1 runs it as `new` too: the A/A check of the corpus)
  local side=$1 seed="$RIG_DIR/$1-seed.sql"
  [ -s "$seed" ] || docker run --rm --entrypoint cat "$OLD_IMAGE" /seed/seed.sql > "$seed"
  db_fresh "$side" "$seed"
  "$WEB_DIR/orig/env.sh" "$RIG_DIR/$side.env" "$(port_of "$side")" "$(db_port_of "$side")" "$URL"
  docker run -d --name "$PREFIX-$side" --network host -u "$(id -u):$(id -g)" -e HOME=/tmp --env-file "$RIG_DIR/$side.env" \
    -e PORT="$(port_of "$side")" -e PHP_CLI_SERVER_WORKERS=4 "$OLD_IMAGE" >/dev/null
}
start_new() {
  local seed="$RIG_DIR/new-seed-data.sql"
  # the port creates its own schema on an empty database (php artisan ip:schema), then the rows of the original's seed are loaded
  [ -s "$seed" ] || docker run --rm --entrypoint cat "$OLD_IMAGE" /seed/seed-data.sql > "$seed"
  : > "$RIG_DIR/empty.sql"
  db_fresh new "$RIG_DIR/empty.sql"
  "$WEB_DIR/orig/env.sh" "$RIG_DIR/new.env" "$(port_of new)" "$(db_port_of new)" "$URL"
  docker run --rm --network host -u "$(id -u):$(id -g)" -e HOME=/tmp --env-file "$RIG_DIR/new.env" -e LD_PRELOAD= -w /app \
    "$NEW_IMAGE" php artisan ip:schema -q
  docker exec -i "$PREFIX-new-db" mariadb -uroot -proot ip < "$seed"
  docker run -d --name "$PREFIX-new" --network host -u "$(id -u):$(id -g)" -e HOME=/tmp --env-file "$RIG_DIR/new.env" \
    -e PORT="$(port_of new)" -e PHP_CLI_SERVER_WORKERS=4 "$NEW_IMAGE" >/dev/null
}

cmd=${1:-}
case "$cmd" in
  fetch)
    if [ ! -d "$RIG_DIR/orig-src/.git" ]; then git clone -q "$ORIGINAL_REPO" "$RIG_DIR/orig-src"; fi
    git -C "$RIG_DIR/orig-src" checkout -q "$ORIGINAL_SHA"
    [ "$(git -C "$RIG_DIR/orig-src" rev-parse HEAD)" = "$ORIGINAL_SHA" ] || { echo "pin mismatch" >&2; exit 1; }
    ;;
  build-old)
    rm -f "$RIG_DIR"/*seed*.sql
    "$WEB_DIR/build-original.sh" "$RIG_DIR/old-dist"
    ctx="$RIG_DIR/old-ctx"
    rm -rf "$ctx" && mkdir -p "$ctx/app"
    tar -C "$ctx/app" -xzf "$RIG_DIR/old-dist/app.tgz"
    cp "$RIG_DIR/old-dist/seed.sql" "$RIG_DIR/old-dist/seed-data.sql" "$ctx/"
    cp "$HERE/Dockerfile.old" "$ctx/Dockerfile"
    docker build -q --build-arg PHP_IMAGE="$(php_image)" -t "$OLD_IMAGE" "$ctx" >/dev/null
    rm -rf "$ctx"
    ;;
  build-new)
    src=${2:-$PAIR_DIR/port}
    case "${DOCKER_BUILD_FLAGS:-}" in *RWA_FRESH=1*) export RWA_FRESH=1 ;; esac
    # reuse the original this rig built (build-old), if any: same pin, same assets and placeholders, no second build
    RWA_ORIGINAL_DIST="$RIG_DIR/old-dist" "$WEB_DIR/build-port.sh" "$src" "$RIG_DIR/new-dist"
    ctx="$RIG_DIR/new-ctx"
    rm -rf "$ctx" && mkdir -p "$ctx/app"
    tar -C "$ctx/app" -xzf "$RIG_DIR/new-dist/app.tgz"
    cp "$HERE/Dockerfile.new" "$ctx/Dockerfile"
    # shellcheck disable=SC2086
    docker build -q ${DOCKER_BUILD_FLAGS:-} --build-arg PHP_IMAGE="$(php_image)" -t "$NEW_IMAGE" "$ctx" >/dev/null
    rm -rf "$ctx"
    ;;
  up) : ;;
  reset)
    side=${2:?old or new}
    stop_app "$side"
    case "$side" in
      old) start_original old ;;
      new) if [ "${RWA_RIG_AA:-}" = 1 ]; then start_original new; else start_new; fi ;;
      *) echo "reset old|new" >&2; exit 2 ;;
    esac
    wait_ready "$side"
    ;;
  restart)
    [ "${2:-}" = new ] || { echo "restart new" >&2; exit 2; }
    stop_app new; start_new; wait_ready new
    ;;
  logs)
    out=${2:?dir}; mkdir -p "$out"
    for s in old new; do docker logs "$PREFIX-$s" > "$out/side-$s.log" 2>&1 || true; done
    ;;
  down) stop_all ;;
  *) echo "usage: rig.sh fetch|build-old|build-new [dir]|up|reset old|new|restart new|logs <dir>|down" >&2; exit 2 ;;
esac
