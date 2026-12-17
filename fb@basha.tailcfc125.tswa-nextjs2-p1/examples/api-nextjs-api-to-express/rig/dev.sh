#!/bin/bash
# Proof rig for "Next.js app vs its Express extraction". Linux + Docker only. No image builds: the two apps run in
# stock node:22 containers with their folders bind-mounted (NEW_SRC=<dir> swaps in another port, e.g. the Hono one), the database is one postgres:17 with a database per side.
#   dev.sh fetch-old     clone the MIT original at the pinned commit into $ROOT/old
#   dev.sh up            start postgres, install + build both apps, start both (first run takes minutes)
#   dev.sh reset old|new empty the side's database (instant, the service keeps running)
#   dev.sh seed old|new  insert the demo rows of rig/seed.sql (after a reset)
#   dev.sh down          stop and remove everything this script created
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=${RWA_NEXT_ROOT:-$HOME/rwa-next}
OLD_REPO=https://github.com/likui628/next-fullstack-realworld-app
OLD_COMMIT=896dad69e00c04946077bd4472c4a223dc7c0303
NET=rwan
PORT_OLD=18091 PORT_NEW=18092
# The same public URL on both sides, so redirects and callback URLs are comparable.
AUTH_URL=http://app.rwa.test
SECRET=rwa-test-secret-not-a-secret
TABLES='"user","follows","article","favorites","comment","articles_tags","tag"'
UIDGID="$(id -u):$(id -g)"

env_for() { # db name
  printf -- '-e NEXTAUTH_URL=%s -e NEXTAUTH_SECRET=%s -e POSTGRES_PRISMA_URL=postgresql://postgres:postgres@rwan-pg:5432/%s -e POSTGRES_URL_NON_POOLING=postgresql://postgres:postgres@rwan-pg:5432/%s -e DEFAULT_USER_AVATAR= -e NEXT_TELEMETRY_DISABLED=1' \
    "$AUTH_URL" "$SECRET" "$1" "$1"
}
node_run() { # dir db args...
  local dir=$1 db=$2; shift 2
  # shellcheck disable=SC2046
  docker run --rm --network $NET --dns 1.1.1.1 --dns 8.8.8.8 -u "$UIDGID" -e HOME=/tmp -v "$dir:/app" -v "$ROOT/npm-cache:/tmp/.npm" -w /app $(env_for "$db") node:22 "$@"
}
wait_http() { local i; for i in $(seq 1 90); do curl -s -m 2 -o /dev/null "http://127.0.0.1:$1$2" && return 0; sleep 1; done; echo "port $1 not ready" >&2; return 1; }

case "${1:-}" in
  fetch-old)
    mkdir -p "$ROOT"
    [ -d "$ROOT/old/.git" ] || git clone -q "$OLD_REPO" "$ROOT/old"
    git -C "$ROOT/old" checkout -q "$OLD_COMMIT"; echo "old at $(git -C "$ROOT/old" rev-parse --short HEAD)" ;;
  up)
    mkdir -p "$ROOT/npm-cache" "$ROOT/new"
    docker network create $NET >/dev/null 2>&1 || true
    docker inspect rwan-pg >/dev/null 2>&1 || docker run -d --name rwan-pg --network $NET -e POSTGRES_PASSWORD=postgres \
      --tmpfs /var/lib/postgresql/data postgres:17-alpine >/dev/null
    until docker exec rwan-pg pg_isready -U postgres >/dev/null 2>&1; do sleep 1; done
    for db in old_db new_db; do
      have=$(docker exec rwan-pg psql -U postgres -tAc "select 1 from pg_database where datname='$db'")
      [ "$have" = 1 ] || docker exec rwan-pg psql -U postgres -c "create database $db" >/dev/null
    done
    # new app: copy sources (never node_modules), install, generate, build
    rsync -a --delete --exclude node_modules --exclude dist "${NEW_SRC:-$HERE/../port}/" "$ROOT/new/"
    node_run "$ROOT/new" new_db sh -c "npm install --no-audit --no-fund --loglevel=error && npm run build && npx prisma db push --skip-generate >/dev/null"
    [ -d "$ROOT/old/node_modules" ] || node_run "$ROOT/old" old_db sh -c "npm ci --no-audit --no-fund --loglevel=error && npx prisma generate && npx prisma db push --skip-generate >/dev/null"
    [ -d "$ROOT/old/.next" ] || node_run "$ROOT/old" old_db sh -c "npx prisma db push --skip-generate >/dev/null && npm run build"
    for side in old new; do
      docker rm -f rwan-$side >/dev/null 2>&1 || true
      port=$PORT_OLD; cmd="npx next start -p 3000"; [ $side = new ] && { port=$PORT_NEW; cmd="node dist/src/server.js"; }
      # shellcheck disable=SC2046
      docker run -d --name rwan-$side --network $NET -p "127.0.0.1:$port:3000" -u "$UIDGID" -e HOME=/tmp -e PORT=3000 \
        -v "$ROOT/$side:/app" -w /app $(env_for ${side}_db) node:22 sh -c "$cmd" >/dev/null
    done
    wait_http $PORT_OLD /api/auth/csrf; wait_http $PORT_NEW /api/auth/csrf; echo "old :$PORT_OLD  new :$PORT_NEW" ;;
  sync-new) # after editing port/: copy, rebuild, restart
    rsync -a --delete --exclude node_modules --exclude dist "${NEW_SRC:-$HERE/../port}/" "$ROOT/new/"
    node_run "$ROOT/new" new_db sh -c "npm install --no-audit --no-fund --loglevel=error && npm run build"
    docker restart rwan-new >/dev/null; wait_http $PORT_NEW /api/auth/csrf ;;
  rebuild-new) # compile only (no install), restart; used by mutants.py
    node_run "$ROOT/new" new_db sh -c "npx tsc -p tsconfig.json"
    docker restart rwan-new >/dev/null; wait_http $PORT_NEW /api/auth/csrf ;;
  reset)
    side=${2:?usage: dev.sh reset old|new}
    docker exec rwan-pg psql -U postgres -d "${side}_db" -c "truncate $TABLES cascade" >/dev/null
    port=$PORT_OLD; [ "$side" = new ] && port=$PORT_NEW
    wait_http $port /api/auth/csrf ;;
  seed) # demo data for screen comparisons: users alice, bob, carol (password secret123), 5 articles, tags, comments
    side=${2:?usage: dev.sh seed old|new}
    pw=$(node_run "$ROOT/new" new_db node -e "process.stdout.write(require('bcrypt').hashSync('secret123',10))")
    docker exec -i rwan-pg psql -U postgres -d "${side}_db" -v ON_ERROR_STOP=1 -v pw="$pw" -q < "$HERE/seed.sql" ;;
  down)
    docker rm -f rwan-old rwan-new rwan-pg >/dev/null 2>&1 || true
    docker network rm $NET >/dev/null 2>&1 || true ;;
  *) echo "usage: dev.sh fetch-old|up|sync-new|rebuild-new|reset old|new|seed old|new|down" >&2; exit 2 ;;
esac
