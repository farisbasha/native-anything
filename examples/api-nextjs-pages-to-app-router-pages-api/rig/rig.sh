#!/bin/bash
# Rig contract for `rwa` API proofs (docs/api-proofs.md), for "Next.js Pages Router vs its App Router port". Linux + Docker.
# The web proof of the same pair uses it too (packs/nextjs-pages-to-app-router/examples/saas-starter-kit/*.sh).
#   fetch                 clone the pinned original (pins.env) into $RIG_DIR/src/old and check the SHA
#   build-old             docker build the original, unchanged (rig/Dockerfile.old)
#   build-new [port-dir]  docker build the port (default: ../port next to this rig)
#   up                    network, PostgreSQL (one database per side), both sides, the seed
#   up-side old|new       the same for one side only (the web proof captures one side at a time)
#   restart new           restart ONLY the port from its current image (the seeded-defect runner)
#   reset old|new         reload the seed (rig/seed.sql) into the side's database; the service keeps running
#   logs <dir>            side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
# Env overrides: RWA_RIG_PREFIX (container names), RWA_RIG_PORT_OLD / RWA_RIG_PORT_NEW (host ports; the config's baseUrls read the
# same variables), RWA_RIG_OLD_IMAGE / RWA_RIG_NEW_IMAGE, RWA_RIG_SMTP_PORT (the API proof's mail sink on the host; unset: no mail).
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
P=${RWA_RIG_PREFIX:-rwa-npapi}
NET=$P-net
OLD_IMAGE=${RWA_RIG_OLD_IMAGE:-rwa-npapi-old}
NEW_IMAGE=${RWA_RIG_NEW_IMAGE:-rwa-npapi-new}
PG=$P-pg
port_of() { case $1 in old) echo "${RWA_RIG_PORT_OLD:-18301}" ;; *) echo "${RWA_RIG_PORT_NEW:-18302}" ;; esac; }
# Both sides listen on 4002 inside their container (the original's own port) and are told that address (NEXTAUTH_URL,
# APP_URL): Next.js builds the URLs it redirects to from the server's own host and port, so both sides write the same ones.
# boxyhq.com, api.dicebear.com and Svix's API hosts resolve to 127.0.0.1 inside the containers, where nothing answers on 443, on
# both sides: the shell logo (next/image, fetched by the server), the default avatar and the webhook calls (`SVIX_API_KEY` unset is
# the string "undefined", so the original calls Svix) fail at once the same way and never depend on a live outside host.
# FEATURE_TEAM_WEBHOOK=false turns Svix off by the original's own switch (lib/svix.ts), so creating a team or signing up
# succeeds instead of failing on that call (PREREG amendment of 18 Dec).
SECRET=rwa-proof-secret-not-a-secret-0123456789abcdef
ENVS=(-e NEXTAUTH_URL=http://localhost:4002 -e APP_URL=http://localhost:4002 -e NEXTAUTH_SECRET=$SECRET
  -e NEXTAUTH_SESSION_STRATEGY=jwt -e AUTH_PROVIDERS=credentials -e CONFIRM_EMAIL=false -e HIDE_LANDING_PAGE=false
  -e NEXT_PUBLIC_DARK_MODE=false -e DISABLE_NON_BUSINESS_EMAIL_SIGNUP=false -e TZ=UTC -e NEXT_TELEMETRY_DISABLED=1
  -e FEATURE_TEAM_WEBHOOK=false
  --add-host boxyhq.com:127.0.0.1 --add-host api.dicebear.com:127.0.0.1 --add-host api.svix.com:127.0.0.1
  --add-host api.eu.svix.com:127.0.0.1 --add-host api.us.svix.com:127.0.0.1 --add-host api.in.svix.com:127.0.0.1)
# Mail: `up` (the API proof) points both sides at the proof's SMTP sink (saas-starter-kit.api.json, sinks.smtp, port 18325 on the
# host); `up-side` (the web proof) sends no mail unless RWA_RIG_SMTP_PORT is set. Without SMTP_HOST the original skips sending.
smtp_envs() {
  [ -n "${RWA_RIG_SMTP_PORT:-}" ] || return 0
  ENVS+=(--add-host host.docker.internal:host-gateway -e SMTP_HOST=host.docker.internal -e "SMTP_PORT=$RWA_RIG_SMTP_PORT"
    -e "SMTP_FROM=Starter Kit <no-reply@example.com>")
}

clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
  [ -z "$(git -C "$3" status --porcelain)" ] || { echo "the original's checkout is not clean" >&2; exit 1; }
}
wait_ready() {
  local side=$1 i
  for i in $(seq 1 ${READY_SECONDS:-300}); do
    if [ "$(curl -s -m 3 -o /dev/null -w '%{http_code}' "http://127.0.0.1:$(port_of "$side")/api/health")" = 200 ]; then echo "$side ready"; return 0; fi
    docker inspect -f '{{.State.Running}}' "$P-$side" 2>/dev/null | grep -q true || break
    sleep 1
  done
  echo "$side NOT ready" >&2; docker logs --tail 80 "$P-$side" >&2 || true; return 1
}
start_net() {
  docker network inspect $NET >/dev/null 2>&1 || docker network create $NET >/dev/null
  if ! docker inspect $PG >/dev/null 2>&1; then
    # PostgreSQL 16.4: the version of the original's docker-compose.yml.
    docker run -d --name $PG --network $NET --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=postgres -e TZ=UTC -e PGTZ=UTC \
      --health-cmd "pg_isready -U postgres" --health-interval 2s --health-retries 60 postgres:16.4-alpine -c timezone=UTC -c fsync=off >/dev/null
    local i db
    for i in $(seq 1 120); do [ "$(docker inspect -f '{{.State.Health.Status}}' $PG)" = healthy ] && break; sleep 1; done
    for db in old_db new_db; do docker exec $PG psql -U postgres -q -c "create database $db" >/dev/null; done
  fi
}
start_side() { # side: each image applies its own Prisma migrations to its empty database, then starts `next start`
  local side=$1 image
  [ "$side" = old ] && image=$OLD_IMAGE || image=$NEW_IMAGE
  docker rm -f "$P-$side" >/dev/null 2>&1 || true
  docker exec $PG psql -U postgres -q -c "drop database if exists ${side}_db with (force)" -c "create database ${side}_db" >/dev/null
  docker run -d --name "$P-$side" --network $NET -p "127.0.0.1:$(port_of "$side"):4002" "${ENVS[@]}" \
    -e "DATABASE_URL=postgresql://postgres:postgres@$PG:5432/${side}_db" "$image" >/dev/null
}
seed() { docker exec -i $PG psql -U postgres -d "${1}_db" -q -v ON_ERROR_STOP=1 < "$HERE/seed.sql" >/dev/null; }
case "${1:-}" in
  fetch)
    mkdir -p "$RIG_DIR/src"
    clone_at "$OLD_REPO" "$OLD_SHA" "$RIG_DIR/src/old" ;;
  build-old) mkdir -p "$RIG_DIR"; docker build ${DOCKER_BUILD_FLAGS:-} --progress=plain -t $OLD_IMAGE -f "$HERE/Dockerfile.old" "$RIG_DIR/src/old" >"$RIG_DIR/build-old.log" 2>&1 || { tail -80 "$RIG_DIR/build-old.log" >&2; exit 1; } ;;
  build-new)
    mkdir -p "$RIG_DIR"
    docker build ${DOCKER_BUILD_FLAGS:-} --progress=plain --build-arg "FRESH=${RWA_FRESH:-0}" -t $NEW_IMAGE -f "$HERE/Dockerfile.new" "${2:-$PAIR_DIR/port}" >"$RIG_DIR/build-new.log" 2>&1 || { tail -80 "$RIG_DIR/build-new.log" >&2; exit 1; } ;;
  up)
    RWA_RIG_SMTP_PORT=${RWA_RIG_SMTP_PORT:-18325}; smtp_envs
    start_net
    start_side old; start_side new
    wait_ready old; wait_ready new
    seed old; seed new ;;
  up-side)
    side=${2:?usage: rig.sh up-side old|new}
    smtp_envs; start_net; start_side "$side"; wait_ready "$side"; seed "$side" ;;
  restart)
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    RWA_RIG_SMTP_PORT=${RWA_RIG_SMTP_PORT:-18325}; smtp_envs
    start_net; start_side new; wait_ready new; seed new ;;
  reset)
    side=${2:?usage: rig.sh reset old|new}
    seed "$side"
    curl -s -m 5 -o /dev/null "http://127.0.0.1:$(port_of "$side")/api/health" || wait_ready "$side" ;;
  logs) for s in old new; do docker logs "$P-$s" > "${2:?usage: rig.sh logs <dir>}/side-$s.log" 2>&1 || true; done ;;
  down)
    docker rm -f -v "$P-old" "$P-new" $PG >/dev/null 2>&1 || true
    docker network rm $NET >/dev/null 2>&1 || true ;;
  *) echo "usage: rig.sh fetch|build-old|build-new [dir]|up|up-side old|new|restart new|reset old|new|logs <dir>|down" >&2; exit 2 ;;
esac
