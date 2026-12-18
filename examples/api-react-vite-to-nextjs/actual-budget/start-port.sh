#!/usr/bin/env bash
# Starts the port: the sync-server on <port>+100 (fresh copy of the committed data) and the Next.js server on <port>, which
# passes the sync-server's paths to it (next.config.mjs). Usage: start-port.sh <built-dir> <port>. Stops both on SIGTERM.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dist="$(cd "${1:?built dir}" && pwd)"
port="${2:?port}"
run="$(mktemp -d)"
tar -C "$run" -xzf "$dist/server.tgz"
data="$run/data"
mkdir -p "$data" && tar -C "$data" -xzf "$here/seed/server-data.tgz"
api=$((port + 100))
ACTUAL_DATA_DIR="$data" ACTUAL_SERVER_FILES="$data/server-files" ACTUAL_USER_FILES="$data/user-files" ACTUAL_WEB_ROOT="$run" \
  ACTUAL_PORT="$api" ACTUAL_HOSTNAME=127.0.0.1 NODE_ENV=production node "$run/sync-server/build/app.js" &
api_pid=$!
for i in $(seq 1 60); do curl -sf "http://127.0.0.1:$api/health" > /dev/null && break; sleep 1; done
PORT="$port" HOSTNAME=127.0.0.1 NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 node "$run/web/packages/desktop-client/server.js" &
web_pid=$!
trap 'kill $web_pid $api_pid 2>/dev/null; rm -rf "$run"' TERM INT EXIT
wait $web_pid
