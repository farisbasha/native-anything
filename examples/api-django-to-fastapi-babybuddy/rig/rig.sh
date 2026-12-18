#!/bin/bash
# Rig contract for `rwa` API proofs (docs/api-proofs.md). Commands:
#   fetch                 clone the pinned Baby Buddy into $RIG_DIR and verify the SHA
#   build-old             docker build the original (unpatched)
#   build-new [port-dir]  docker build the port (default: ../port next to this rig); extra flags from $DOCKER_BUILD_FLAGS
#   up                    PostgreSQL, a template database per side (the original's Django migrations, the port's Alembic
#                         migrations; then both sides' own `createuser` and two API keys), both services, the two proxies
#   restart new           recreate ONLY the port from its current image (the original and PostgreSQL keep running)
#   reset old|new         a fresh copy of that side's template database, service ready
#   logs <dir>            side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
# Every container uses the host network. Each side answers behind a small proxy (hostproxy.py) that sends
# `Host: babybuddy.test`, so absolute URLs (API root, list links) name the same host on both sides.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
P=${RWA_RIG_PREFIX:-rwa-bb}
OLD_IMAGE=${RWA_RIG_OLD_IMAGE:-rwa-bb-old}
NEW_IMAGE=${RWA_RIG_NEW_IMAGE:-rwa-bb-new}
PROXY_IMAGE=mirror.gcr.io/library/python:3.12-slim-bookworm
PGPORT=15281
PGPASS=rwa-bb-pg-pass
SECRET_KEY=rwa-babybuddy-proof-secret-key
CLOCK=2026-06-15T12:00:00Z
READER_KEY=0000000000000000000000000000000000reader
CARER_KEY=00000000000000000000000000000000000carer
proxy_port() { case $1 in old) echo "${RWA_RIG_PORT_OLD:-18281}" ;; *) echo "${RWA_RIG_PORT_NEW:-18282}" ;; esac; }
app_port() { case $1 in old) echo 18471 ;; *) echo 18472 ;; esac; }  # behind the proxies; host network
db_of() { case $1 in old) echo bb_old ;; *) echo bb_new ;; esac; }
psqlx() { docker exec -i "$P-pg" psql -p $PGPORT -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
dburl() { echo "postgres://postgres:$PGPASS@127.0.0.1:$PGPORT/$1"; }
# the same clock, seed and time zone on both sides (rig/clock/sitecustomize.py)
SIDE_ENV=(-e TZ=UTC -e PYTHONPATH=/rwa-clock -e "RWA_CLOCK=$CLOCK" -e RWA_SEED=1 -e "SECRET_KEY=$SECRET_KEY"
  -e ALLOWED_HOSTS=babybuddy.test -v "$HERE/clock:/rwa-clock:ro")

clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
}
running() { [ "$(docker inspect -f '{{.State.Running}}' "$1" 2>/dev/null)" = true ]; }
wait_ready() {
  local side=$1 i
  for i in $(seq 1 240); do
    # the side itself first (the proxy answers as soon as it runs), then through the proxy
    if curl -s -m 2 -o /dev/null "http://127.0.0.1:$(app_port "$side")/api/" \
      && curl -s -m 2 -o /dev/null "http://127.0.0.1:$(proxy_port "$side")/api/"; then return 0; fi
    sleep 0.5
  done
  echo "$side NOT ready" >&2
  docker logs --tail 40 "$P-$side" >&2 || true
  return 1
}
keys() { # template database: the two fixed API keys
  psqlx -d "$1" -c "insert into authtoken_token (key, created, user_id) select '$READER_KEY', now(), id from auth_user where username = 'reader'" \
    -c "insert into authtoken_token (key, created, user_id) select '$CARER_KEY', now(), id from auth_user where username = 'carer'" >/dev/null
}
template_old() {
  psqlx -d postgres -c "create database tpl_old" >/dev/null
  docker run --rm --network host "${SIDE_ENV[@]}" -e "DATABASE_URL=$(dburl tpl_old)" "$OLD_IMAGE" sh -c \
    "python manage.py migrate -v 0 && python manage.py createuser --username reader --password reader-pass-1 --read-only -v 0 \
     && python manage.py createuser --username carer --password carer-pass-1 --caregiver -v 0"
  keys tpl_old
}
template_new() {
  psqlx -d postgres -c "drop database if exists tpl_new" -c "create database tpl_new" >/dev/null
  docker run --rm --network host "${SIDE_ENV[@]}" -e "DATABASE_URL=$(dburl tpl_new)" "$NEW_IMAGE" sh -c \
    "alembic upgrade head >/dev/null && python -m app.manage createuser --username reader --password reader-pass-1 --read-only >/dev/null \
     && python -m app.manage createuser --username carer --password carer-pass-1 --caregiver >/dev/null"
  keys tpl_new
}
fresh_db() { # side
  psqlx -d postgres -c "drop database if exists $(db_of "$1") with (force)" -c "create database $(db_of "$1") template tpl_$1" >/dev/null
}
start_side() { # side
  local s=$1 image
  image=$([ "$s" = old ] && echo "$OLD_IMAGE" || echo "$NEW_IMAGE")
  docker rm -f "$P-$s" >/dev/null 2>&1 || true
  fresh_db "$s"
  docker run -d --name "$P-$s" --network host "${SIDE_ENV[@]}" -e "PORT=$(app_port "$s")" \
    -e "DATABASE_URL=$(dburl "$(db_of "$s")")" "$image" >/dev/null
  if ! running "$P-proxy-$s"; then
    docker rm -f "$P-proxy-$s" >/dev/null 2>&1 || true
    docker run -d --name "$P-proxy-$s" --network host -v "$HERE/hostproxy.py:/hostproxy.py:ro" "$PROXY_IMAGE" \
      python /hostproxy.py "$(proxy_port "$s")" "$(app_port "$s")" babybuddy.test >/dev/null
  fi
}
start_pg() {
  docker rm -f -v "$P-pg" >/dev/null 2>&1 || true
  docker run -d --name "$P-pg" --network host --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=$PGPASS \
    --health-cmd "pg_isready -p $PGPORT -U postgres" --health-interval 2s --health-retries 30 \
    mirror.gcr.io/library/postgres:17-alpine postgres -c port=$PGPORT -c fsync=off >/dev/null
  local i
  for i in $(seq 1 60); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' "$P-pg")" = healthy ] && break
    sleep 1
  done
  [ "$(docker inspect -f '{{.State.Health.Status}}' "$P-pg")" = healthy ] || { echo "postgres not healthy" >&2; return 1; }
}
case "${1:-}" in
  fetch)
    mkdir -p "$RIG_DIR/src"
    clone_at "$OLD_REPO" "$OLD_SHA" "$RIG_DIR/src/babybuddy" ;;
  build-old)
    ctx="$RIG_DIR/ctx-old"
    rm -rf "$ctx"
    mkdir -p "$ctx"
    tar -C "$RIG_DIR/src" --exclude=.git --exclude=node_modules -cf - babybuddy | tar -C "$ctx" -xf -
    docker build -q -t "$OLD_IMAGE" -f "$HERE/Dockerfile.old" "$ctx" ;;
  build-new)
    port=${2:-$PAIR_DIR/port}
    # shellcheck disable=SC2086
    docker build ${DOCKER_BUILD_FLAGS:-} -q -t "$NEW_IMAGE" -f "$HERE/Dockerfile.new" "$port" ;;
  up)
    start_pg
    template_old
    template_new
    start_side old
    start_side new
    wait_ready old; wait_ready new ;;
  restart)
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    rm -f "$RIG_DIR/.last-reset"
    running "$P-pg" || { start_pg; template_old; }
    template_new
    start_side new
    wait_ready new ;;
  reset)
    s=${2:?usage: rig.sh reset old|new}
    case $s in old | new) ;; *) echo "unknown side $s" >&2; exit 2 ;; esac
    # A side keeps one thing outside its database: the state of Python's random generator, which draws a new tag's
    # colour. It is seeded when the process starts (rig/clock/sitecustomize.py), so the process restarts whenever a new
    # pass begins (the previous reset was of the other side, or none); inside a pass a fresh copy of the template is
    # enough, and both sides then make the same draws in the same order.
    mkdir -p "$RIG_DIR"
    last=$(cat "$RIG_DIR/.last-reset" 2>/dev/null || true)
    echo "$s" > "$RIG_DIR/.last-reset"
    if running "$P-$s" && [ "$last" = "$s" ] && [ -z "${RIG_FULL_RESET:-}" ]; then fresh_db "$s"; else start_side "$s"; fi
    wait_ready "$s" ;;
  logs)
    d=${2:?usage: rig.sh logs <dir>}
    docker logs "$P-old" > "$d/side-old.log" 2>&1 || true
    docker logs "$P-new" > "$d/side-new.log" 2>&1 || true ;;
  down)
    rm -f "$RIG_DIR/.last-reset"
    docker rm -f -v "$P-old" "$P-new" "$P-proxy-old" "$P-proxy-new" "$P-pg" >/dev/null 2>&1 || true ;;
  *) echo "usage: rig.sh fetch|build-old|build-new|up|restart new|reset old|new|logs <dir>|down" >&2; exit 2 ;;
esac
