#!/bin/bash
# Rig contract for `rwa` API proofs (see docs/api-proofs.md). Commands:
#   fetch                 clone the pinned Laravel app (and the spec repo) into $RIG_DIR, apply the side-effect patch, verify the SHAs
#   build-old             docker build the original (Laravel, patched)
#   build-new [port-dir]  docker build the port (default: ../port next to this rig); extra `docker build` flags come from
#                         $DOCKER_BUILD_FLAGS
#   up                    start both sides (one PostgreSQL, a database per side)
#   restart new           restart only the port from the image build-new made (the seeded-defect runner uses it)
#   reset old|new         fresh database, service running and ready
#   logs <dir>            write side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
# All containers use the host network so they reach the mail and webhook sinks `rwa prove api` opens on 127.0.0.1.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
OLD_IMAGE=rwa-lg-old
NEW_IMAGE=rwa-lg-new
PGPASS=rwa-lg-pg-pass
# a function, not `declare -A`: stock macOS bash 3.2 has no associative arrays
port_of() { case $1 in old | laravel) echo 18311 ;; *) echo 18312 ;; esac; }

clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
}
wait_ready() {
  local side=$1 i
  for i in $(seq 1 180); do
    if curl -s -m 2 -o /dev/null "http://127.0.0.1:$(port_of "$side")/api/tags"; then return 0; fi
    sleep 0.5
  done
  echo "$side NOT ready" >&2
  docker logs --tail 40 "$(container_of "$side")" >&2 || true
  return 1
}
container_of() { case $1 in old | laravel) echo rwa-lg-laravel ;; *) echo rwa-lg-go ;; esac; }
psqlx() { docker exec -i rwa-lg-pg psql -p 15201 -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
laravel_env() { # db args...
  printf '%s\n' -e PORT=18311 -e API_RATE_LIMIT=100000 -e APP_ENV=production -e APP_DEBUG=false \
    -e "APP_KEY=base64:cndhLWNvbmR1aXQtbGFyYXZlbC1maXh0dXJlLWtleSE=" -e LOG_CHANNEL=stderr -e QUEUE_CONNECTION=sync \
    -e MAIL_MAILER=smtp -e "MAIL_HOST=${RWA_SMTP_HOST:-127.0.0.1}" -e "MAIL_PORT=${RWA_SMTP_PORT:-2525}" \
    -e MAIL_FROM_ADDRESS=conduit@example.test -e MAIL_FROM_NAME=Conduit -e "WEBHOOK_URL=${RWA_HTTP_SINK_URL:-}"
}
start_laravel() { # name db-args...
  local name=$1
  shift
  docker rm -f "$name" >/dev/null 2>&1 || true
  # shellcheck disable=SC2046
  docker run -d --name "$name" --network host $(laravel_env | tr '\n' ' ') "$@" "$OLD_IMAGE" >/dev/null
}
start_laravel_pg() {
  start_laravel rwa-lg-laravel -e DB_CONNECTION=pgsql -e DB_HOST=127.0.0.1 -e DB_PORT=15201 -e DB_DATABASE=laravel \
    -e DB_USERNAME=postgres -e "DB_PASSWORD=$PGPASS"
}
start_go() {
  docker rm -f rwa-lg-go >/dev/null 2>&1 || true
  psqlx -d golang -c "drop schema public cascade; create schema public" >/dev/null
  docker run -d --name rwa-lg-go --network host -e PORT=18312 \
    -e "DATABASE_URL=postgres://postgres:$PGPASS@127.0.0.1:15201/golang" \
    -e "JWT_SECRET=base64:cndhLWNvbmR1aXQtbGFyYXZlbC1maXh0dXJlLWtleSE=" \
    -e "MAIL_HOST=${RWA_SMTP_HOST:-127.0.0.1}" -e "MAIL_PORT=${RWA_SMTP_PORT:-2525}" -e "MAIL_FROM=Conduit <conduit@example.test>" \
    -e "WEBHOOK_URL=${RWA_HTTP_SINK_URL:-}" "$NEW_IMAGE" >/dev/null
}
start_pg() {
  docker rm -f -v rwa-lg-pg >/dev/null 2>&1 || true
  docker run -d --name rwa-lg-pg --network host --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=$PGPASS \
    --health-cmd "pg_isready -p 15201 -U postgres" --health-interval 2s --health-retries 30 \
    postgres:17-alpine postgres -c port=15201 -c fsync=off >/dev/null
  local i
  for i in $(seq 1 60); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' rwa-lg-pg)" = healthy ] && break
    sleep 1
  done
  [ "$(docker inspect -f '{{.State.Health.Status}}' rwa-lg-pg)" = healthy ] || { echo "postgres not healthy" >&2; return 1; }
  psqlx -d postgres -c "create database laravel" -c "create database golang" >/dev/null
}
case "${1:-}" in
  fetch)
    mkdir -p "$RIG_DIR/src"
    if [ ! -f "$RIG_DIR/src/laravel/.rwa-patched" ]; then
      rm -rf "$RIG_DIR/src/laravel"
      clone_at "$OLD_REPO" "$OLD_SHA" "$RIG_DIR/src/laravel"
      for p in "$PAIR_DIR"/laravel-patches/*.patch; do git -C "$RIG_DIR/src/laravel" apply "$p"; done
      touch "$RIG_DIR/src/laravel/.rwa-patched"
    fi
    clone_at "$SPEC_REPO" "$SPEC_SHA" "$RIG_DIR/spec" ;;
  build-old)
    ctx="$RIG_DIR/ctx-old"
    rm -rf "$ctx"
    mkdir -p "$ctx"
    tar -C "$RIG_DIR/src" --exclude=.git -cf - laravel | tar -C "$ctx" -xf -
    cp "$HERE/laravel-entrypoint.sh" "$ctx/"
    docker build -q -t $OLD_IMAGE -f "$HERE/Dockerfile.old" "$ctx" ;;
  build-new) docker buildx build ${DOCKER_BUILD_FLAGS:-} --load -q -t $NEW_IMAGE -f "$HERE/Dockerfile.new" "${2:-$PAIR_DIR/port}" ;;
  up)
    start_pg
    start_laravel_pg
    start_go
    wait_ready old; wait_ready new ;;
  restart)
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    start_go; wait_ready new ;;
  reset)
    s=${2:?usage: rig.sh reset old|new}
    case $s in
      old | laravel) start_laravel_pg ;;
      new | go) start_go ;;
      *) echo "unknown side $s" >&2; exit 2 ;;
    esac
    wait_ready "$s" ;;
  logs)
    d=${2:?usage: rig.sh logs <dir>}
    docker logs rwa-lg-laravel > "$d/side-old.log" 2>&1 || true
    docker logs rwa-lg-go > "$d/side-new.log" 2>&1 || true ;;
  down)
    docker rm -f -v rwa-lg-laravel rwa-lg-go rwa-lg-pg >/dev/null 2>&1 || true ;;
  *) echo "usage: rig.sh fetch|build-old|build-new|up|restart new|reset old|new|logs <dir>|down" >&2; exit 2 ;;
esac
