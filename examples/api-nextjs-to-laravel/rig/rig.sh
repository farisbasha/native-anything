#!/bin/bash
# Rig contract for `rwa` API proofs (docs/api-proofs.md), for "full-stack Next.js vs its Laravel port". Linux + Docker.
# The web proof of the same pair uses it too (packs/nextjs-to-laravel/examples/saas-starter/*.sh).
#   fetch                 clone the pinned original (pins.env) into $RIG_DIR/src/old, check the SHA, then `certs`
#   certs                 a throw-away certificate for the Stripe double (api.stripe.com), in $RIG_DIR/stripe
#   build-old             docker build the original's dependencies (`next build` runs when it starts: the pricing page reads Stripe)
#   build-new [port-dir]  docker build the port (default: ../port next to this rig)
#   up                    network, PostgreSQL (one database per side), the Stripe double, both sides; writes $RIG_DIR/vars.json
#   up-side old|new       the same for one side only (the web proof captures one side at a time)
#   restart new           restart ONLY the port from its current image (the seeded-defect runner)
#   reset old|new         reload the seed (rig/seed.sql) into the side's database; the service keeps running
#   logs <dir>            side-old.log and side-new.log into <dir>
#   down                  stop and remove everything this rig started
# Env overrides: RWA_RIG_PREFIX (container names), RWA_RIG_PORT_OLD / RWA_RIG_PORT_NEW (host ports, the config's baseUrls read the
# same variables), RWA_RIG_OLD_IMAGE / RWA_RIG_NEW_IMAGE.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
PAIR_DIR=$(cd "$HERE/.." && pwd)
RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
. "$PAIR_DIR/pins.env"
P=${RWA_RIG_PREFIX:-rwa-nl}
NET=$P
OLD_IMAGE=${RWA_RIG_OLD_IMAGE:-rwa-nl-old}
NEW_IMAGE=${RWA_RIG_NEW_IMAGE:-rwa-nl-new}
PG=$P-pg
STRIPE=$P-stripe
port_of() { case $1 in old) echo "${RWA_RIG_PORT_OLD:-18241}" ;; *) echo "${RWA_RIG_PORT_NEW:-18242}" ;; esac; }
# Both sides listen on 3000 inside their container: the original builds its redirect URLs from its own host and port
# (http://localhost:3000/...), and the port is told the same address (APP_URL).
SECRET=rwa-proof-secret-not-a-secret-0123456789
ENVS=(-e AUTH_SECRET=$SECRET -e STRIPE_SECRET_KEY=sk_test_rwa -e STRIPE_WEBHOOK_SECRET=whsec_rwa -e BASE_URL=http://localhost:3000 -e TZ=UTC)

clone_at() { # repo sha dir
  if [ ! -d "$3/.git" ]; then git clone -q "$1" "$3"; fi
  git -C "$3" fetch -q origin "$2" 2>/dev/null || true
  git -C "$3" checkout -q "$2"
  [ "$(git -C "$3" rev-parse HEAD)" = "$2" ] || { echo "pin mismatch in $3" >&2; exit 1; }
  [ -z "$(git -C "$3" status --porcelain)" ] || { echo "the original's checkout is not clean" >&2; exit 1; }
}
wait_ready() {
  local side=$1 i
  for i in $(seq 1 ${READY_SECONDS:-420}); do
    if curl -s -m 2 -o /dev/null "http://127.0.0.1:$(port_of "$side")/api/user"; then echo "$side ready"; return 0; fi
    docker inspect -f '{{.State.Running}}' "$P-$side" 2>/dev/null | grep -q true || break
    sleep 1
  done
  echo "$side NOT ready" >&2; docker logs --tail 80 "$P-$side" >&2 || true; return 1
}
start_net() {
  docker network inspect $NET >/dev/null 2>&1 || docker network create $NET >/dev/null
  if ! docker inspect $PG >/dev/null 2>&1; then
    docker run -d --name $PG --network $NET --tmpfs /var/lib/postgresql/data -e POSTGRES_PASSWORD=postgres -e TZ=UTC -e PGTZ=UTC \
      --health-cmd "pg_isready -U postgres" --health-interval 2s --health-retries 60 postgres:17-alpine -c timezone=UTC >/dev/null
    local i db
    for i in $(seq 1 120); do [ "$(docker inspect -f '{{.State.Health.Status}}' $PG)" = healthy ] && break; sleep 1; done
    for db in old_db new_db; do docker exec $PG psql -U postgres -q -c "create database $db" >/dev/null; done
  fi
  if ! docker inspect $STRIPE >/dev/null 2>&1; then
    docker run -d --name $STRIPE --network $NET --network-alias api.stripe.com -v "$RIG_DIR/stripe:/m:ro" -v "$HERE/stripe-mock.mjs:/stripe-mock.mjs:ro" \
      node:22-slim node /stripe-mock.mjs /m >/dev/null
  fi
}
schema_old() { # the original's own migration (Drizzle SQL), as `pnpm db:migrate` applies it
  docker exec -i $PG psql -U postgres -d old_db -q -v ON_ERROR_STOP=1 < "$RIG_DIR/src/old/lib/db/migrations/0000_soft_the_anarchist.sql" >/dev/null
}
start_side() { # side
  local side=$1
  docker rm -f "$P-$side" >/dev/null 2>&1 || true
  if [ "$side" = old ]; then
    schema_old
    docker run -d --name "$P-old" --network $NET -p "127.0.0.1:$(port_of old):3000" "${ENVS[@]}" \
      -e "POSTGRES_URL=postgres://postgres:postgres@$PG:5432/old_db" -e NODE_EXTRA_CA_CERTS=/m/cert.pem -v "$RIG_DIR/stripe:/m:ro" \
      "$OLD_IMAGE" >/dev/null
  else
    docker run -d --name "$P-new" --network $NET -p "127.0.0.1:$(port_of new):3000" "${ENVS[@]}" \
      -e DB_HOST=$PG -e DB_DATABASE=new_db -e DB_PASSWORD=postgres -e APP_URL=http://localhost:3000 \
      -e STRIPE_CA_BUNDLE=/m/cert.pem -v "$RIG_DIR/stripe:/m:ro" "$NEW_IMAGE" >/dev/null
  fi
}
seed() { docker exec -i $PG psql -U postgres -d "${1}_db" -q -v ON_ERROR_STOP=1 < "$HERE/seed.sql" >/dev/null; }
action_ids() { # server-action ids of this build, by exported name, for the corpus (chain.varsFile)
  docker exec "$P-old" node -e '
    const m = require("/app/.next/server/server-reference-manifest.json").node; const o = {};
    for (const [id, v] of Object.entries(m)) o["act_" + v.exportedName] = id;
    process.stdout.write(JSON.stringify(o, null, 2));' > "$RIG_DIR/vars.json"
}
case "${1:-}" in
  fetch)
    mkdir -p "$RIG_DIR/src"
    clone_at "$OLD_REPO" "$OLD_SHA" "$RIG_DIR/src/old"
    "$0" certs ;;
  certs)
    mkdir -p "$RIG_DIR/stripe"
    [ -f "$RIG_DIR/stripe/cert.pem" ] || openssl req -x509 -newkey rsa:2048 -nodes -keyout "$RIG_DIR/stripe/key.pem" -out "$RIG_DIR/stripe/cert.pem" \
      -subj /CN=api.stripe.com -addext subjectAltName=DNS:api.stripe.com -days 30 2>/dev/null
    chmod a+r "$RIG_DIR/stripe/key.pem" ;;
  build-old) docker build ${DOCKER_BUILD_FLAGS:-} --progress=plain -t $OLD_IMAGE -f "$HERE/Dockerfile.old" "$RIG_DIR/src/old" >"$RIG_DIR/build-old.log" 2>&1 || { tail -60 "$RIG_DIR/build-old.log" >&2; exit 1; } ;;
  build-new)
    mkdir -p "$RIG_DIR"
    docker build ${DOCKER_BUILD_FLAGS:-} --progress=plain --build-arg "FRESH=${RWA_FRESH:-0}" -t $NEW_IMAGE -f "$HERE/Dockerfile.new" "${2:-$PAIR_DIR/port}" >"$RIG_DIR/build-new.log" 2>&1 || { tail -60 "$RIG_DIR/build-new.log" >&2; exit 1; } ;;
  up)
    start_net
    start_side old; start_side new
    wait_ready new; wait_ready old
    seed old; seed new
    action_ids ;;
  up-side)
    side=${2:?usage: rig.sh up-side old|new}
    start_net; start_side "$side"; wait_ready "$side"; seed "$side"
    [ "$side" = new ] || action_ids ;;
  restart)
    [ "${2:-}" = new ] || { echo "usage: rig.sh restart new" >&2; exit 2; }
    start_net; start_side new; wait_ready new; seed new ;;
  reset)
    side=${2:?usage: rig.sh reset old|new}
    seed "$side"
    curl -s -m 5 -o /dev/null "http://127.0.0.1:$(port_of "$side")/api/user" || wait_ready "$side" ;;
  logs) for s in old new; do docker logs "$P-$s" > "${2:?usage: rig.sh logs <dir>}/side-$s.log" 2>&1 || true; done ;;
  down)
    docker rm -f -v "$P-old" "$P-new" $PG $STRIPE >/dev/null 2>&1 || true
    docker network rm $NET >/dev/null 2>&1 || true ;;
  *) echo "usage: rig.sh fetch|certs|build-old|build-new [dir]|up|up-side old|new|restart new|reset old|new|logs <dir>|down" >&2; exit 2 ;;
esac
