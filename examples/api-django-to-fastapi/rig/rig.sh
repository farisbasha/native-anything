#!/bin/bash
# Rig contract for `rwa` API proofs (see docs/api-proofs.md). Commands:
#   fetch                 clone the pinned Django Ninja app (and the spec repo) into $RIG_DIR, apply the side-effect patch, verify the SHAs
#   build-old             docker build the original (Django, patched)
#   build-new [port-dir]  docker build the port (default: ../port next to this rig); extra `docker build` flags come from
#                         $DOCKER_BUILD_FLAGS; PLANT=name,name seeds defects from planted/
#   up                    start both sides (one PostgreSQL, a database per side)
#   restart new           recreate ONLY the port from its current image on a fresh database (the original and PostgreSQL keep running);
#                         the seeded-defect runner calls it after build-new
#   reset old|new         fresh database, service running and ready
#   logs <dir>            write side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
# All containers use the host network so they reach the mail and webhook sinks `rwa prove api` opens on 127.0.0.1.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
OLD_IMAGE=rwa-df-old
NEW_IMAGE=rwa-df-new
PGPASS=rwa-df-pg-pass
# the project's own SECRET_KEY (config/settings.py): the port signs tokens with the same value
SECRET_KEY='django-insecure-2jr-1j1%i(%pqej_8_ujp9l2n1vl%^i9y390o^n&nj_(z8!+ke'
# a function, not `declare -A`: stock macOS bash 3.2 has no associative arrays
port_of() { case $1 in old | django) echo 18221 ;; *) echo 18222 ;; esac; }
container_of() { case $1 in old | django) echo rwa-df-old ;; *) echo rwa-df-new ;; esac; }
db_of() { case $1 in old | django) echo django ;; *) echo fastapi ;; esac; }

clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
}
wait_ready() {
  local side=$1 i
  for i in $(seq 1 240); do
    if curl -s -m 2 -o /dev/null "http://127.0.0.1:$(port_of "$side")/api/tags"; then return 0; fi
    sleep 0.5
  done
  echo "$side NOT ready" >&2
  docker logs --tail 40 "$(container_of "$side")" >&2 || true
  return 1
}
psqlx() { docker exec -i rwa-df-pg psql -p 15221 -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
TABLES="accounts_user, accounts_user_followers, articles_tag, articles_article, articles_article_tags, articles_article_favorites, comments_comment, jwt_ninja_session"
# A running container can be reset by emptying the tables when it already has the sink addresses of this run.
same_sinks() {
  local env
  env=$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$1" 2>/dev/null) || return 1
  grep -qx "MAIL_PORT=${RWA_SMTP_PORT:-2525}" <<<"$env" && grep -qx "WEBHOOK_URL=${RWA_HTTP_SINK_URL:-}" <<<"$env"
}
running() { [ "$(docker inspect -f '{{.State.Running}}' "$1" 2>/dev/null)" = true ]; }
start_old() {
  docker rm -f rwa-df-old >/dev/null 2>&1 || true
  psqlx -d django -c "drop schema public cascade; create schema public" >/dev/null
  # jwtninja 1.1.0 does not read the JWT_NINJA dict of settings.py (default 300 s); the documented JWT_* environment
  # variable gives the 7 days the dict was written for, so a long run does not outlive its tokens. The service
  # migrates the empty schema at start.
  docker run -d --name rwa-df-old --network host -e PORT=18221 \
    -e "DATABASE_URL=postgresql://postgres:$PGPASS@127.0.0.1:15221/django" -e "ALLOWED_HOSTS=127.0.0.1;localhost" \
    -e JWT_ACCESS_TOKEN_EXPIRE_SECONDS=604800 \
    -e "MAIL_HOST=${RWA_SMTP_HOST:-127.0.0.1}" -e "MAIL_PORT=${RWA_SMTP_PORT:-2525}" -e "MAIL_FROM=Conduit <conduit@example.test>" \
    -e "WEBHOOK_URL=${RWA_HTTP_SINK_URL:-}" "$OLD_IMAGE" >/dev/null
}
start_new() {
  docker rm -f rwa-df-new >/dev/null 2>&1 || true
  psqlx -d fastapi -c "drop schema public cascade; create schema public" >/dev/null
  docker run -d --name rwa-df-new --network host -e PORT=18222 \
    -e "DATABASE_URL=postgres://postgres:$PGPASS@127.0.0.1:15221/fastapi" -e "JWT_SECRET=$SECRET_KEY" \
    -e JWT_ACCESS_TOKEN_EXPIRE_SECONDS=604800 \
    -e "MAIL_HOST=${RWA_SMTP_HOST:-127.0.0.1}" -e "MAIL_PORT=${RWA_SMTP_PORT:-2525}" -e "MAIL_FROM=Conduit <conduit@example.test>" \
    -e "WEBHOOK_URL=${RWA_HTTP_SINK_URL:-}" "$NEW_IMAGE" >/dev/null
}
start_pg() {
  docker rm -f -v rwa-df-pg >/dev/null 2>&1 || true
  docker run -d --name rwa-df-pg --network host --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=$PGPASS \
    --health-cmd "pg_isready -p 15221 -U postgres" --health-interval 2s --health-retries 30 \
    postgres:17-alpine postgres -c port=15221 -c fsync=off >/dev/null
  local i
  for i in $(seq 1 60); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' rwa-df-pg)" = healthy ] && break
    sleep 1
  done
  [ "$(docker inspect -f '{{.State.Health.Status}}' rwa-df-pg)" = healthy ] || { echo "postgres not healthy" >&2; return 1; }
  psqlx -d postgres -c "create database django" -c "create database fastapi" >/dev/null
}
case "${1:-}" in
  fetch)
    mkdir -p "$RIG_DIR/src"
    if [ ! -f "$RIG_DIR/src/django-ninja/.rwa-patched" ]; then
      rm -rf "$RIG_DIR/src/django-ninja"
      clone_at "$OLD_REPO" "$OLD_SHA" "$RIG_DIR/src/django-ninja"
      git -C "$RIG_DIR/src/django-ninja" apply "$PAIR_DIR/django-patches/0001-side-effects.patch"
      touch "$RIG_DIR/src/django-ninja/.rwa-patched"
    fi
    clone_at "$SPEC_REPO" "$SPEC_SHA" "$RIG_DIR/spec" ;;
  build-old)
    ctx="$RIG_DIR/ctx-old"
    rm -rf "$ctx"
    mkdir -p "$ctx"
    tar -C "$RIG_DIR/src" --exclude=.git -cf - django-ninja | tar -C "$ctx" -xf -
    cp "$HERE/django-entrypoint.sh" "$ctx/"
    docker build -q -t $OLD_IMAGE -f "$HERE/Dockerfile.old" "$ctx" ;;
  build-new)
    port=${2:-$PAIR_DIR/port}
    plant=${PLANT:-}
    if [ -n "$plant" ]; then
      ctx="$RIG_DIR/ctx-new"
      rm -rf "$ctx"
      mkdir -p "$ctx/.planted"
      tar -C "$port" --exclude=__pycache__ -cf - . | tar -C "$ctx" -xf -
      cp "$PAIR_DIR"/planted/*.patch "$ctx/.planted/"
      port=$ctx
    fi
    # shellcheck disable=SC2086
    docker build ${DOCKER_BUILD_FLAGS:-} -q -t $NEW_IMAGE --build-arg "PLANT=$plant" -f "$HERE/Dockerfile.new" "$port" ;;
  up)
    start_pg
    start_old
    start_new
    wait_ready old; wait_ready new ;;
  restart)
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    running rwa-df-pg || start_pg
    start_new
    wait_ready new ;;
  reset)
    s=${2:?usage: rig.sh reset old|new}
    case $s in
      old | django)
        # Later resets: empty the application tables and restart the identity counters. Neither service keeps state
        # outside the database, so this is a fresh database for them, in well under a second.
        if running rwa-df-old && same_sinks rwa-df-old && [ -z "${RIG_FULL_RESET:-}" ]; then
          psqlx -d django -c "truncate $TABLES restart identity cascade" >/dev/null
        else
          start_old
        fi ;;
      new | fastapi)
        if running rwa-df-new && same_sinks rwa-df-new && [ -z "${RIG_FULL_RESET:-}" ]; then
          psqlx -d fastapi -c "truncate $TABLES restart identity cascade" >/dev/null
        else
          start_new
        fi ;;
      *) echo "unknown side $s" >&2; exit 2 ;;
    esac
    wait_ready "$s" ;;
  logs)
    d=${2:?usage: rig.sh logs <dir>}
    docker logs rwa-df-old > "$d/side-old.log" 2>&1 || true
    docker logs rwa-df-new > "$d/side-new.log" 2>&1 || true ;;
  down)
    docker rm -f -v rwa-df-old rwa-df-new rwa-df-pg >/dev/null 2>&1 || true ;;
  *) echo "usage: rig.sh fetch|build-old|build-new|up|restart new|reset old|new|logs <dir>|down" >&2; exit 2 ;;
esac
