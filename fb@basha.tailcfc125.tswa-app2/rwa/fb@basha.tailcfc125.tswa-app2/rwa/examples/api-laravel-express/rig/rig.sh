#!/bin/bash
# Rig for the Laravel to Express example.
# usage: rig.sh up | up-mysql | reset <laravel|laravel-mysql|express> | build-express (PLANT=name,name for seeded defects) | down | clean-images
set -euo pipefail
cd "$(dirname "$0")"
DC="docker compose -f docker-compose.yml -p rwa2"
declare -A PORT=([laravel]=18101 [laravel-mysql]=18101 [express]=18102)
wait_ready() {
  local i
  for i in $(seq 1 90); do
    if curl -s -m 2 -o /dev/null "http://127.0.0.1:${PORT[$1]}/api/tags"; then return 0; fi
    sleep 0.5
  done
  echo "$1 NOT ready" >&2; return 1
}
# Fast reset is possible when the running container already has the sink addresses of this run.
same_sinks() {
  local env
  env=$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' "$1" 2>/dev/null) || return 1
  grep -qx "MAIL_PORT=${RWA_SMTP_PORT:-2525}" <<<"$env" && grep -qx "WEBHOOK_URL=${RWA_HTTP_SINK_URL:-}" <<<"$env"
}
psqlx() { docker exec -i rwa2-pg psql -p 15432 -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
case "${1:-}" in
  up)
    SRC=$(cd .. && pwd)/src/laravel
    if [ ! -d "$SRC" ]; then
      git clone https://github.com/f1amy/laravel-realworld-example-app "$SRC"   # MIT
      git -C "$SRC" checkout -q c14fb83
      git -C "$SRC" apply "$(cd .. && pwd)/laravel-patches/0001-side-effects.patch"
    fi
    $DC build
    $DC up -d rwa2-pg
    for i in $(seq 1 60); do docker exec rwa2-pg pg_isready -p 15432 -U postgres -q && break; sleep 1; done
    psqlx -d postgres -c "create database laravel" -c "create database express" ;;
  up-mysql)
    $DC --profile mysql build rwa2-laravel
    $DC --profile mysql up -d rwa2-mysql ;;
  reset)
    n=${2:?usage: rig.sh reset laravel|laravel-mysql|express}
    case $n in
      laravel)
        if same_sinks rwa2-laravel && [ "$(docker inspect -f '{{.State.Running}}' rwa2-laravel)" = true ]; then
          docker exec rwa2-laravel php artisan migrate:fresh --force >/dev/null   # about 2 s
        else
          $DC up -d --no-build --force-recreate --no-deps rwa2-laravel
        fi ;;
      laravel-mysql)
        # laravel and laravel-mysql share port 18101: only one of them runs at a time
        if same_sinks rwa2-laravel-mysql && [ "$(docker inspect -f '{{.State.Running}}' rwa2-laravel-mysql 2>/dev/null)" = true ]; then
          docker exec rwa2-laravel-mysql php artisan migrate:fresh --force >/dev/null
        else
          $DC stop rwa2-laravel >/dev/null 2>&1 || true
          $DC --profile mysql up -d --no-build --force-recreate --no-deps rwa2-laravel-mysql
        fi ;;
      express)
        psqlx -d express -c "drop schema public cascade; create schema public" >/dev/null
        if same_sinks rwa2-express && [ "$(docker inspect -f '{{.State.Running}}' rwa2-express)" = true ]; then
          docker exec rwa2-express node dist/src/migrate.js >/dev/null
        else
          $DC up -d --no-build --force-recreate --no-deps rwa2-express
        fi ;;
      *) echo "unknown backend" >&2; exit 2 ;;
    esac
    wait_ready "$n" ;;
  build-express) $DC build rwa2-express ;;
  down) $DC --profile mysql down -v ;;
  clean-images) docker rmi rwa2-laravel rwa2-express mirror.gcr.io/library/mysql:8.4 || true; echo "left in place on purpose: postgres:17-alpine (may be shared)"; true ;;
  *) echo "usage: rig.sh up|reset <laravel|express>|down|clean-images" >&2; exit 2 ;;
esac
