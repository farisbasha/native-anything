#!/bin/bash
# Rig contract for `rwa` API proofs (see docs/api-proofs.md). Commands:
#   fetch                 clone the pinned Symfony Demo into $RIG_DIR/orig-src and verify the SHA
#   build-old             build the original (the web proof's build-original.sh) and wrap it in the image rwa-sl-old
#   build-new [port-dir]  docker build the Laravel port (default: ../port) as rwa-sl-new; extra flags from $DOCKER_BUILD_FLAGS
#   up                    start the proxy (one nginx, one address per side, both send the same Host header)
#   reset old|new         stop this side, copy a fresh database, start it again, wait until it answers
#   restart new           restart the port from its last image on a fresh database (seeded-defect runs)
#   logs <dir>            write side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
# Why a proxy: the application writes absolute URLs (security redirects, the RSS feed, the delete form) from the Host header. Each
# side gets its own address (old 18130, new 18132) and the proxy passes `Host: demo.test` to both, as one domain name would in
# production, so both write the same URLs without a normaliser that could hide a wrong host. The SMTP sink gets the comment mails.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
REPO_ROOT=$(cd "$PAIR_DIR/../.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
WEB_DIR=$REPO_ROOT/packs/symfony-to-laravel/examples/symfony-demo
OLD_IMAGE=${RWA_RIG_OLD_IMAGE:-rwa-sl-old}
NEW_IMAGE=${RWA_RIG_NEW_IMAGE:-rwa-sl-new}
PREFIX=${RWA_RIG_PREFIX:-rwa-sl}
PROXY_IMAGE=mirror.gcr.io/library/nginx:1.27-alpine@sha256:65645c7bb6a0661892a8b03b89d0743208a18dd2f3f17a54ef4b76fb8e2f2a10
port_of() { case $1 in old) echo 18131 ;; *) echo 18133 ;; esac; }       # the applications
proxy_port_of() { case $1 in old) echo 18130 ;; *) echo 18132 ;; esac; } # what `rwa prove api` calls
SECRET=rwa-proof-secret
FROZEN="2026-06-01 12:00:00"
FAKETIME_LIB=/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1
mkdir -p "$RIG_DIR"

php_image() { RWA_PHP_IMAGE=${RWA_PHP_IMAGE:-rwa-sl-php} "$WEB_DIR/php/image.sh"; }
wait_ready() {
  local i
  for i in $(seq 1 120); do
    if curl -s -m 2 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$(proxy_port_of "$1")/en/blog/" | grep -q 200; then return 0; fi
    sleep 0.5
  done
  echo "$1 NOT ready" >&2
  docker logs --tail 60 "$PREFIX-$1" >&2 || true
  return 1
}
stop_side() { docker rm -f "$PREFIX-$1" >/dev/null 2>&1 || true; }
stop_all() { docker rm -f "$PREFIX-old" "$PREFIX-new" "$PREFIX-proxy" >/dev/null 2>&1 || true; }
start_proxy() {
  docker rm -f "$PREFIX-proxy" >/dev/null 2>&1 || true
  mkdir -p "$RIG_DIR"
  local conf="$RIG_DIR/proxy.conf" s
  : > "$conf"
  for s in old new; do
    cat >> "$conf" <<NGINX
server {
  listen 127.0.0.1:$(proxy_port_of $s);
  client_max_body_size 8m;
  location / {
    proxy_pass http://127.0.0.1:$(port_of $s);
    proxy_set_header Host demo.test;
    proxy_http_version 1.1;
    proxy_buffering off;
  }
}
NGINX
  done
  docker run -d --name "$PREFIX-proxy" --network host -v "$conf:/etc/nginx/conf.d/default.conf:ro" "$PROXY_IMAGE" >/dev/null
}
smtp_dsn() { echo "smtp://${RWA_SMTP_HOST:-127.0.0.1}:${RWA_SMTP_PORT:-2525}"; }

start_original() { # side: the original on that side's address (RWA_RIG_AA=1 runs it as `new` too: the A/A check of the corpus)
  local side=$1 data="$RIG_DIR/$1-data"
  rm -rf "$data" && mkdir -p "$data"
  docker run --rm --entrypoint cat "$OLD_IMAGE" /app/data/database.sqlite > "$data/database.sqlite"
  chmod -R a+rwX "$data"
  docker run -d --name "$PREFIX-$side" --network host -e PORT="$(port_of "$side")" -e APP_SECRET=$SECRET -e PHP_CLI_SERVER_WORKERS=4 \
    -e "MAILER_DSN=$(smtp_dsn)" -e "FAKETIME=$FROZEN" -e FAKETIME_DONT_RESET=1 -e LD_PRELOAD=$FAKETIME_LIB \
    -v "$data:/app/data" "$OLD_IMAGE" >/dev/null
}
start_new() {
  local data="$RIG_DIR/new-data"
  rm -rf "$data" && mkdir -p "$data"
  chmod -R a+rwX "$data"
  # the port builds its own schema (migrations) and loads its own seed, then serves
  docker run -d --name "$PREFIX-new" --network host -e PORT="$(port_of new)" -e APP_SECRET=$SECRET \
    -e "MAILER_DSN=$(smtp_dsn)" -e DB_DATABASE=/data/database.sqlite -e PHP_CLI_SERVER_WORKERS=4 \
    -e "FAKETIME=$FROZEN" -e FAKETIME_DONT_RESET=1 -e RWA_FAKETIME_LIB=$FAKETIME_LIB \
    -v "$data:/data" "$NEW_IMAGE" >/dev/null
}

cmd=${1:-}
case "$cmd" in
  fetch)
    if [ ! -d "$RIG_DIR/orig-src/.git" ]; then git clone -q "$ORIGINAL_REPO" "$RIG_DIR/orig-src"; fi
    git -C "$RIG_DIR/orig-src" checkout -q "$ORIGINAL_SHA"
    [ "$(git -C "$RIG_DIR/orig-src" rev-parse HEAD)" = "$ORIGINAL_SHA" ] || { echo "pin mismatch" >&2; exit 1; }
    ;;
  build-old)
    "$WEB_DIR/build-original.sh" "$RIG_DIR/old-dist"
    ctx="$RIG_DIR/old-ctx"
    rm -rf "$ctx" && mkdir -p "$ctx/app"
    tar -C "$ctx/app" -xzf "$RIG_DIR/old-dist/app.tgz"
    cp "$HERE/Dockerfile.old" "$ctx/Dockerfile"
    docker build -q --build-arg PHP_IMAGE="$(php_image)" -t "$OLD_IMAGE" "$ctx" >/dev/null
    rm -rf "$ctx"
    ;;
  build-new)
    src=${2:-$PAIR_DIR/port}
    # the monthly fresh run passes --build-arg RWA_FRESH=1: build-port.sh then lets Composer take the newest allowed versions
    case "${DOCKER_BUILD_FLAGS:-}" in *RWA_FRESH=1*) export RWA_FRESH=1 ;; esac
    # reuse the original this rig built (build-old), if any: same pin, same assets, no second build
    RWA_ORIGINAL_APP="$RIG_DIR/old-dist/app.tgz" "$WEB_DIR/build-port.sh" "$src" "$RIG_DIR/new-dist"
    ctx="$RIG_DIR/new-ctx"
    rm -rf "$ctx" && mkdir -p "$ctx/app"
    tar -C "$ctx/app" -xzf "$RIG_DIR/new-dist/app.tgz"
    cp "$HERE/Dockerfile.new" "$ctx/Dockerfile"
    # shellcheck disable=SC2086
    docker build -q ${DOCKER_BUILD_FLAGS:-} --build-arg PHP_IMAGE="$(php_image)" -t "$NEW_IMAGE" "$ctx" >/dev/null
    rm -rf "$ctx"
    ;;
  up) start_proxy ;;
  reset)
    side=${2:?old or new}
    stop_side "$side"
    docker inspect "$PREFIX-proxy" >/dev/null 2>&1 || start_proxy
    case "$side" in
      old) start_original old ;;
      new) if [ "${RWA_RIG_AA:-}" = 1 ]; then start_original new; else start_new; fi ;;
      *) echo "reset old|new" >&2; exit 2 ;;
    esac
    wait_ready "$side"
    ;;
  restart)
    [ "${2:-}" = new ] || { echo "restart new" >&2; exit 2; }
    # the proof's own stop step (rig.sh down) removed the proxy after the previous run: bring it back first
    docker inspect "$PREFIX-proxy" >/dev/null 2>&1 || start_proxy
    stop_side new; start_new; wait_ready new
    ;;
  logs)
    out=${2:?dir}; mkdir -p "$out"
    for s in old new proxy; do docker logs "$PREFIX-$s" > "$out/side-$s.log" 2>&1 || true; done
    ;;
  down) stop_all ;;
  *) echo "usage: rig.sh fetch|build-old|build-new [dir]|up|reset old|new|restart new|logs <dir>|down" >&2; exit 2 ;;
esac
