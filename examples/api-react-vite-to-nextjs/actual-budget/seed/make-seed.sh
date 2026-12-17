#!/usr/bin/env bash
# Makes the data folder of the sync-server: one server password and one budget of made-up data (seed.mjs), uploaded through
# Actual's own API package. Usage: make-seed.sh <actual-checkout> <out.tgz>. Both sides start from a copy of this folder.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$(cd "${1:?actual checkout}" && pwd)"
out="${2:?out.tgz}"
work="$(mktemp -d)"
port=18190
export ACTUAL_DATA_DIR="$work/data" ACTUAL_SERVER_FILES="$work/data/server-files" ACTUAL_USER_FILES="$work/data/user-files"
mkdir -p "$ACTUAL_SERVER_FILES" "$ACTUAL_USER_FILES"
ACTUAL_PORT=$port ACTUAL_HOSTNAME=127.0.0.1 ACTUAL_WEB_ROOT="$work" NODE_ENV=production \
  node "$src/packages/sync-server/build/app.js" > "$work/server.log" 2>&1 &
pid=$!
trap 'kill $pid 2>/dev/null || true' EXIT
for i in $(seq 1 60); do curl -sf "http://127.0.0.1:$port/health" > /dev/null && break; sleep 1; done
curl -sf -X POST -H 'content-type: application/json' -d '{"password":"rwa-demo"}' "http://127.0.0.1:$port/account/bootstrap" > /dev/null
mkdir -p "$work/api-data"
NODE_PATH="$src/node_modules" node "$here/seed.mjs" "$src/packages/api" "http://127.0.0.1:$port" "$work/api-data"
kill $pid; wait $pid 2>/dev/null || true
trap - EXIT
tar -C "$work/data" -czf "$out" .
rm -rf "$work"
