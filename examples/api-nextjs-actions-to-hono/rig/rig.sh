#!/bin/bash
# Rig contract for `rwa` API proofs (docs/api-proofs.md), for "TaxHacker (Next.js server actions) vs its Hono port". Linux + Docker.
#   fetch                 clone the pinned original (pins.env) into $RIG_DIR/src/old and verify the SHA
#   build-old             docker build the original (its own Dockerfile minus the syntax line; `next build` runs in the build)
#   build-new [port-dir]  docker build the port (default: ../port next to this rig)
#   up                    start postgres (a database per side), the original, the port, the code-peek helper; write $RIG_DIR/vars.json
#   restart new           restart ONLY the port from its current image (the original and the databases keep running; `reset` empties)
#   reset old|new         empty the side (database, upload folder), seed two users with the original's own defaults, restart the side
#   logs <dir>            write side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
# Own container names and ports by default (rwath-*, 18195/18196, helper 18197); env overrides: RWA_RIG_PREFIX,
# RWA_RIG_PORT_OLD/NEW/PEEK, RWA_RIG_OLD_IMAGE/NEW_IMAGE.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
P=${RWA_RIG_PREFIX:-rwath}
NET=$P
OLD_IMAGE=${RWA_RIG_OLD_IMAGE:-rwa-th-old}
NEW_IMAGE=${RWA_RIG_NEW_IMAGE:-rwa-th-new}
PG=$P-pg
PEEK=$P-peek
# a function, not `declare -A`: stock macOS bash 3.2 has no associative arrays
port_of() { case $1 in old) echo "${RWA_RIG_PORT_OLD:-18195}" ;; *) echo "${RWA_RIG_PORT_NEW:-18196}" ;; esac; }
PEEK_PORT=${RWA_RIG_PORT_PEEK:-18197}
SECRET=rwa-test-secret-not-a-secret-32chars
PGBASE=postgresql://postgres:postgres@$PG:5432
# every table except _prisma_migrations (the original's entrypoint runs `migrate deploy` at every start)
TABLES='users, sessions, account, verification, settings, categories, projects, fields, files, transactions, currencies, app_data, progress'

clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
}
wait_ready() {
  local side=$1 i
  for i in $(seq 1 ${READY_SECONDS:-240}); do
    if [ "$(curl -s -m 2 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$(port_of "$side")/api/auth/ok")" = 200 ]; then echo "$side ready"; return 0; fi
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
start_app() { # side. Cloud mode (sessions are cookies). BASE_URL is the side's own URL: server actions reject another Origin.
  local side=$1 image=$OLD_IMAGE
  [ "$side" = new ] && image=$NEW_IMAGE
  docker rm -f "$P-$side" >/dev/null 2>&1 || true
  docker run -d --name "$P-$side" --network $NET -p "127.0.0.1:$(port_of "$side"):7331" -e PORT=7331 \
    -e SELF_HOSTED_MODE=false -e DISABLE_SIGNUP=false -e "BASE_URL=http://127.0.0.1:$(port_of "$side")" \
    -e "BETTER_AUTH_SECRET=$SECRET" -e "DATABASE_URL=$PGBASE/${side}_db" -e UPLOAD_PATH=/app/upload \
    -e RESEND_API_KEY=re_fake -e TZ=UTC -e NEXT_TELEMETRY_DISABLED=1 "$image" >/dev/null
}
start_peek() {
  docker rm -f $PEEK >/dev/null 2>&1 || true
  docker run -d --name $PEEK --network $NET -p "127.0.0.1:$PEEK_PORT:8080" -e "PG_BASE=$PGBASE" \
    -v "$HERE/otp-peek.mjs:/app/otp-peek.mjs:ro" --entrypoint node "$OLD_IMAGE" /app/otp-peek.mjs >/dev/null
}
# Action ids belong to one build of the original: read them from its manifest, write {"act_<exportedName>": id}.
write_vars() {
  mkdir -p "$RIG_DIR"
  docker run --rm --entrypoint cat "$OLD_IMAGE" .next/server/server-reference-manifest.json \
    | jq '[.node | to_entries[] | select(.value.exportedName | endswith("Action")) | {key: ("act_" + .value.exportedName), value: .key}] | from_entries' \
    > "$RIG_DIR/vars.json"
  echo "vars.json: $(jq length "$RIG_DIR/vars.json") action ids"
}
reset_side() { # side
  local side=$1 c=$P-$side
  docker stop "$c" >/dev/null 2>&1 || true
  docker exec $PG psql -U postgres -d "${side}_db" -v ON_ERROR_STOP=1 -q -c "truncate $TABLES cascade" >/dev/null
  docker exec $PG psql -U postgres -d "${side}_db" -v ON_ERROR_STOP=1 -q -c \
    "insert into users (id, email, name, updated_at) values ('00000000-0000-4000-8000-0000000000a1','ann@rwa.test','Ann', now()), ('00000000-0000-4000-8000-0000000000b2','bob@rwa.test','Bob', now())" >/dev/null
  docker run --rm --network $NET -e "DATABASE_URL=$PGBASE/${side}_db" -v "$HERE/seed-defaults.ts:/app/rig-seed.ts:ro" \
    --entrypoint node_modules/.bin/tsx "$OLD_IMAGE" /app/rig-seed.ts >/dev/null
  # the upload folder lives in the container: removing the container empties it; start_app makes a new one
  # (better-auth's rate limiter is in memory, the restart also resets it)
  start_app "$side"
  wait_ready "$side"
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
    start_peek
    write_vars
    wait_ready new; wait_ready old ;;
  restart)
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    start_pg
    start_app new
    wait_ready new ;;
  reset)
    side=${2:?usage: rig.sh reset old|new}
    reset_side "$side" ;;
  logs) for s in old new; do docker logs "$P-$s" > "${2:?usage: rig.sh logs <dir>}/side-$s.log" 2>&1 || true; done ;;
  down)
    docker rm -f -v "$P-old" "$P-new" $PEEK $PG >/dev/null 2>&1 || true
    docker network rm $NET >/dev/null 2>&1 || true ;;
  *) echo "usage: rig.sh fetch|build-old|build-new|up|restart new|reset old|new|logs <dir>|down" >&2; exit 2 ;;
esac
