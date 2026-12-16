#!/bin/bash
# Rig contract for `rwa` API proofs (docs/api-proofs.md), for "Next.js app vs its Express port". Linux + Docker.
#   fetch                 clone the pinned original (pins.env) into $RIG_DIR/src/old and verify the SHA
#   build-old             docker build the original (dependencies and Prisma client; `next build` runs at `up`)
#   build-new [port-dir]  docker build the port (default: ../port next to this rig)
#   up                    start postgres (a database per side), the original (builds itself) and the port
#   restart new           restart ONLY the port from its current image (the old side and the databases keep running; `reset` empties)
#   reset old|new         empty the side's database; the service keeps running and answers
#   seed old|new          demo rows of rig/seed.sql after a reset (screen comparisons)
#   logs <dir>            write side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
# Env overrides (so two proofs or a lane can share a box): RWA_RIG_PREFIX (container names), RWA_RIG_PORT_OLD / RWA_RIG_PORT_NEW
# (the config's baseUrls read the same variables), RWA_RIG_OLD_IMAGE / RWA_RIG_NEW_IMAGE.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
P=${RWA_RIG_PREFIX:-rwan}
NET=$P
OLD_IMAGE=${RWA_RIG_OLD_IMAGE:-rwa-nx-express-old}
NEW_IMAGE=${RWA_RIG_NEW_IMAGE:-rwa-nx-express-new}
PG=$P-pg
# a function, not `declare -A`: stock macOS bash 3.2 has no associative arrays
port_of() { case $1 in old) echo "${RWA_RIG_PORT_OLD:-18091}" ;; *) echo "${RWA_RIG_PORT_NEW:-18092}" ;; esac; }
# The same public URL on both sides, so redirects and callback URLs are comparable.
AUTH_URL=http://app.rwa.test
SECRET=rwa-test-secret-not-a-secret
TABLES='"user","follows","article","favorites","comment","articles_tags","tag"'

clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
}
wait_ready() {
  local side=$1 i
  for i in $(seq 1 ${READY_SECONDS:-360}); do
    if curl -s -m 2 -o /dev/null "http://127.0.0.1:$(port_of "$side")/api/auth/csrf"; then echo "$side ready"; return 0; fi
    sleep 1
  done
  echo "$side NOT ready" >&2; docker logs --tail 60 "$P-$side" >&2 || true; return 1
}
start_pg() {
  docker network inspect $NET >/dev/null 2>&1 || docker network create $NET >/dev/null
  docker inspect $PG >/dev/null 2>&1 && return 0
  docker run -d --name $PG --network $NET --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=postgres \
    --health-cmd "pg_isready -U postgres" --health-interval 2s --health-retries 30 postgres:17-alpine >/dev/null
  local i db
  for i in $(seq 1 60); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' $PG)" = healthy ] && break
    sleep 1
  done
  for db in old_db new_db; do docker exec $PG psql -U postgres -c "create database $db" >/dev/null; done
}
start_app() { # side
  local side=$1 image=$OLD_IMAGE cmd
  cmd="npx prisma db push --skip-generate >/dev/null && npm run build >/dev/null && exec npx next start -p 3000"
  if [ "$side" = new ]; then image=$NEW_IMAGE; cmd=""; fi
  docker rm -f "$P-$side" >/dev/null 2>&1 || true
  # shellcheck disable=SC2086
  docker run -d --name "$P-$side" --network $NET -p "127.0.0.1:$(port_of "$side"):3000" -e PORT=3000 \
    -e "NEXTAUTH_URL=$AUTH_URL" -e "NEXTAUTH_SECRET=$SECRET" \
    -e "POSTGRES_PRISMA_URL=postgresql://postgres:postgres@$PG:5432/${side}_db" \
    -e "POSTGRES_URL_NON_POOLING=postgresql://postgres:postgres@$PG:5432/${side}_db" \
    -e DEFAULT_USER_AVATAR= -e NEXT_TELEMETRY_DISABLED=1 "$image" ${cmd:+sh -c "$cmd"} >/dev/null
}
case "${1:-}" in
  fetch)
    mkdir -p "$RIG_DIR/src"
    clone_at "$OLD_REPO" "$OLD_SHA" "$RIG_DIR/src/old" ;;
  build-old) docker build ${DOCKER_BUILD_FLAGS:-} -q -t $OLD_IMAGE -f "$HERE/Dockerfile.old" "$RIG_DIR/src/old" ;;
  build-new) docker build ${DOCKER_BUILD_FLAGS:-} -q -t $NEW_IMAGE -f "$HERE/Dockerfile.new" "${2:-$PAIR_DIR/port}" ;;
  up)
    start_pg
    start_app old; start_app new
    wait_ready new; wait_ready old ;;
  restart)
    # the seeded-defect runner (scripts/api-proof/mutants.mjs) builds a changed port with build-new, then calls this
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    start_pg
    start_app new
    wait_ready new ;;
  reset)
    side=${2:?usage: rig.sh reset old|new}
    docker exec $PG psql -U postgres -d "${side}_db" -c "truncate $TABLES cascade" >/dev/null
    wait_ready "$side" ;;
  seed)
    side=${2:?usage: rig.sh seed old|new}
    pw=$(docker run --rm --entrypoint node $NEW_IMAGE -e "process.stdout.write(require('bcrypt').hashSync('secret123',10))")
    docker exec -i $PG psql -U postgres -d "${side}_db" -v ON_ERROR_STOP=1 -v pw="$pw" -q < "$HERE/seed.sql" ;;
  logs) for s in old new; do docker logs "$P-$s" > "${2:?usage: rig.sh logs <dir>}/side-$s.log" 2>&1 || true; done ;;
  down)
    docker rm -f -v "$P-old" "$P-new" $PG >/dev/null 2>&1 || true
    docker network rm $NET >/dev/null 2>&1 || true ;;
  *) echo "usage: rig.sh fetch|build-old|build-new|up|restart new|reset old|new|seed old|new|logs <dir>|down" >&2; exit 2 ;;
esac
