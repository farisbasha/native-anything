#!/bin/bash
# Rig contract for `rwa` API proofs (see docs/api-proofs.md). Commands:
#   fetch                 clone the pinned Ruby China app into $RIG_DIR, apply patches/*.patch (none today), verify the SHA
#   build-old             docker build the original (Rails 8.0.3, Ruby 3.4, production mode)
#   build-new [port-dir]  docker build the port (default: ../port next to this rig); extra `docker build` flags come from
#                         $DOCKER_BUILD_FLAGS
#   up                    start PostgreSQL (a database per side), one Redis per side, both applications
#   reset old|new         fresh fixture data (rig/seed.sql), empty Redis, service running and ready
#   logs <dir>            write side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
# All containers use the host network. The application has no mail or webhook of its own to catch (its jobs go to Sidekiq,
# which this rig does not run), so there are no sinks.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
OLD_IMAGE=rwa-ra-old
NEW_IMAGE=rwa-ra-new
PGPASS=rwa-ra-pg-pass
PG_PORT=15291
# a function, not `declare -A`: stock macOS bash 3.2 has no associative arrays
port_of() { case $1 in old | rails) echo 18291 ;; *) echo 18292 ;; esac; }
redis_port_of() { case $1 in old | rails) echo 16291 ;; *) echo 16292 ;; esac; }
container_of() { case $1 in old | rails) echo rwa-ra-rails ;; *) echo rwa-ra-axum ;; esac; }
db_of() { case $1 in old | rails) echo rails ;; *) echo axum ;; esac; }
# the same site settings on both sides: host name (avatar URLs), the admin e-mail list
SITE_DOMAIN=rwa.test
ADMIN_EMAILS=admin@admin.com

clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
}
wait_ready() {
  local side=$1 i
  for i in $(seq 1 240); do
    if curl -s -m 2 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$(port_of "$side")/api/v3/nodes" | grep -q 200; then return 0; fi
    sleep 0.5
  done
  echo "$side NOT ready" >&2
  docker logs --tail 60 "$(container_of "$side")" >&2 || true
  return 1
}
psqlx() { docker exec -i rwa-ra-pg psql -p $PG_PORT -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
rediscli() { docker exec rwa-ra-redis-"$1" redis-cli -p "$(redis_port_of "$1")" "${@:2}"; }

start_pg() {
  docker rm -f -v rwa-ra-pg >/dev/null 2>&1 || true
  docker run -d --name rwa-ra-pg --network host --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=$PGPASS \
    --health-cmd "pg_isready -p $PG_PORT -U postgres" --health-interval 2s --health-retries 30 \
    mirror.gcr.io/library/postgres:17-alpine postgres -c port=$PG_PORT -c fsync=off -c max_connections=200 >/dev/null
  local i
  for i in $(seq 1 60); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' rwa-ra-pg)" = healthy ] && break
    sleep 1
  done
  [ "$(docker inspect -f '{{.State.Health.Status}}' rwa-ra-pg)" = healthy ] || { echo "postgres not healthy" >&2; return 1; }
  psqlx -d postgres -c "create database rails" -c "create database axum" >/dev/null
}
start_redis() { # old|new
  docker rm -f -v rwa-ra-redis-"$1" >/dev/null 2>&1 || true
  docker run -d --name rwa-ra-redis-"$1" --network host mirror.gcr.io/library/redis:7-alpine \
    redis-server --port "$(redis_port_of "$1")" --save "" --appendonly no >/dev/null
}
start_rails() {
  docker rm -f rwa-ra-rails >/dev/null 2>&1 || true
  docker run -d --name rwa-ra-rails --network host -e PORT=18291 -e RAILS_ENV=production \
    -e "SECRET_KEY_BASE=rwa-ra-fixture-secret-key-base-0123456789abcdef0123456789abcdef0123456789abcdef" \
    -e "DATABASE_URL=postgres://postgres:$PGPASS@127.0.0.1:$PG_PORT/rails" -e "REDIS_URL=redis://127.0.0.1:16291/1" \
    -e "domain=$SITE_DOMAIN" -e "admin_emails=$ADMIN_EMAILS" -e RAILS_LOG_LEVEL=warn -e DISABLE_DATABASE_ENVIRONMENT_CHECK=1 \
    "$OLD_IMAGE" >/dev/null
}
start_axum() {
  docker rm -f rwa-ra-axum >/dev/null 2>&1 || true
  docker run -d --name rwa-ra-axum --network host -e PORT=18292 \
    -e "DATABASE_URL=postgres://postgres:$PGPASS@127.0.0.1:$PG_PORT/axum" \
    -e "SITE_DOMAIN=$SITE_DOMAIN" -e "ADMIN_EMAILS=$ADMIN_EMAILS" -e RWA_STRICT_ACTIVE_MARK=1 "$NEW_IMAGE" >/dev/null
}
# empty every table (not the migration bookkeeping) and load the fixture rows
seed_db() { # old|new
  psqlx -d "$(db_of "$1")" <<'SQL' >/dev/null
do $$ declare r record; begin
  for r in select tablename from pg_tables where schemaname='public' and tablename not in ('schema_migrations','ar_internal_metadata') loop
    execute 'truncate table '||quote_ident(r.tablename)||' restart identity cascade';
  end loop;
end $$;
SQL
  psqlx -d "$(db_of "$1")" < "$HERE/seed.sql" >/dev/null
}
wait_schema() { # old|new: the side created its tables
  local i
  for i in $(seq 1 240); do
    [ "$(psqlx -d "$(db_of "$1")" -At -c "select count(*) from information_schema.tables where table_schema='public' and table_name in ('users','topics','oauth_access_tokens')" 2>/dev/null || true)" = 3 ] && return 0
    sleep 0.5
  done
  echo "$1 schema never appeared" >&2
  return 1
}

case "${1:-}" in
  fetch)
    mkdir -p "$RIG_DIR/src"
    if [ ! -f "$RIG_DIR/src/ruby-china/.rwa-patched" ]; then
      rm -rf "$RIG_DIR/src/ruby-china"
      clone_at "$OLD_REPO" "$OLD_SHA" "$RIG_DIR/src/ruby-china"
      for p in "$PAIR_DIR"/patches/*.patch; do [ -f "$p" ] && git -C "$RIG_DIR/src/ruby-china" apply "$p"; done
      touch "$RIG_DIR/src/ruby-china/.rwa-patched"
    fi ;;
  build-old)
    ctx="$RIG_DIR/ctx-old"
    rm -rf "$ctx"
    mkdir -p "$ctx"
    tar -C "$RIG_DIR/src" --exclude=.git -cf - ruby-china | tar -C "$ctx" -xf -
    cp "$HERE/entrypoint.sh" "$ctx/"
    docker build -q -t $OLD_IMAGE -f "$HERE/Dockerfile.old" "$ctx" ;;
  build-new) docker buildx build ${DOCKER_BUILD_FLAGS:-} --load -q -t $NEW_IMAGE -f "$HERE/Dockerfile.new" "${2:-$PAIR_DIR/port}" ;;
  up)
    start_pg
    start_redis old
    start_redis new
    start_rails
    start_axum
    wait_schema old
    wait_schema new
    seed_db old
    seed_db new
    wait_ready old
    wait_ready new ;;
  restart)
    # the seeded-defect runner (scripts/api-proof/mutants.mjs) builds a changed port with build-new, then restarts only that side
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    start_axum
    seed_db new
    wait_ready new ;;
  reset)
    s=${2:?usage: rig.sh reset old|new}
    case $s in
      old | rails)
        seed_db old
        rediscli old flushall >/dev/null
        wait_ready old ;;
      new | axum)
        seed_db new
        rediscli new flushall >/dev/null
        # the port keeps its response fragments in memory, as Rails keeps them in Redis: a restart empties them
        docker restart rwa-ra-axum >/dev/null
        wait_ready new ;;
      *) echo "unknown side $s" >&2; exit 2 ;;
    esac ;;
  logs)
    d=${2:?usage: rig.sh logs <dir>}
    docker logs rwa-ra-rails > "$d/side-old.log" 2>&1 || true
    docker logs rwa-ra-axum > "$d/side-new.log" 2>&1 || true ;;
  down)
    docker rm -f -v rwa-ra-rails rwa-ra-axum rwa-ra-redis-old rwa-ra-redis-new rwa-ra-pg >/dev/null 2>&1 || true ;;
  *) echo "usage: rig.sh fetch|build-old|build-new|up|restart new|reset old|new|logs <dir>|down" >&2; exit 2 ;;
esac
