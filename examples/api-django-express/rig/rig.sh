#!/bin/bash
# Rig for the Django Ninja to Express example.
# usage: rig.sh fetch | up (fetch + build + start Postgres) | reset <django|express> | build-express (PLANT=name,name for seeded defects) | down | clean-images
set -euo pipefail
cd "$(dirname "$0")"
DC="docker compose -f docker-compose.yml -p rwa3"
declare -A PORT=([django]=18103 [express]=18104)
PIN=33b88f1
wait_ready() {
  local i
  for i in $(seq 1 120); do
    if curl -s -m 2 -o /dev/null "http://127.0.0.1:${PORT[$1]}/api/tags"; then return 0; fi
    sleep 0.5
  done
  echo "$1 NOT ready" >&2; return 1
}
psqlx() { docker exec -i rwa3-pg psql -p 15433 -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
case "${1:-}" in
  fetch)
    # OLD source at the pinned commit, with the fixture patch applied (skipped when src/django-ninja exists)
    if [ ! -d ../src/django-ninja ]; then
      mkdir -p ../src
      git clone https://github.com/c4ffein/realworld-django-ninja ../src/django-ninja
      git -C ../src/django-ninja checkout "$PIN"
      git -C ../src/django-ninja apply "$(cd .. && pwd)/django-patches/0001-side-effects.patch"
    fi ;;
  up)
    "$0" fetch
    $DC build
    $DC up -d rwa3-pg
    for i in $(seq 1 60); do docker exec rwa3-pg pg_isready -p 15433 -U postgres -q && break; sleep 1; done
    psqlx -d postgres -c "create database django" -c "create database express" ;;
  reset)
    n=${2:?usage: rig.sh reset django|express}
    case $n in
      django|express)
        # First call (or a stopped container): empty the schema and start the service, which migrates at start.
        # Later calls: truncate the application tables and restart the identity counters. Both services keep no
        # state outside the database, so this is a fresh database for them, in well under a second.
        if [ "$(docker inspect -f '{{.State.Running}}' "rwa3-$n" 2>/dev/null)" = true ] && [ -z "${RIG_FULL_RESET:-}" ]; then
          psqlx -d "$n" -c "truncate accounts_user, accounts_user_followers, articles_tag, articles_article, articles_article_tags, articles_article_favorites, comments_comment, jwt_ninja_session restart identity cascade" >/dev/null
          # the sink ports change between runs: compose recreates the container only when its environment changed
          $DC up -d --no-build --no-deps "rwa3-$n" >/dev/null 2>&1
        else
          psqlx -d "$n" -c "drop schema public cascade; create schema public" >/dev/null
          $DC up -d --no-build --force-recreate --no-deps "rwa3-$n"
        fi ;;
      *) echo "unknown backend" >&2; exit 2 ;;
    esac
    wait_ready "$n" ;;
  build-express) $DC build rwa3-express ;;
  down) $DC down -v ;;
  clean-images) docker rmi rwa3-django rwa3-express ;;
  *) echo "usage: rig.sh fetch|up|reset <django|express>|build-express|down|clean-images" >&2; exit 2 ;;
esac
