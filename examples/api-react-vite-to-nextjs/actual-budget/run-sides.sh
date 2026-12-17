#!/usr/bin/env bash
# Shared by start-original.sh and start-port.sh: the sync-server on <port>+100 with a fresh copy of the seed data, and serve.mjs on
# <port> for the given web root. Usage: run-sides.sh <web-root> <port> <seed.tgz> <sync-server app.js>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
web="$1" port="$2" seed="$3" app="$4"
api=$((port + 100))
data="$(mktemp -d)"
tar -C "$data" -xzf "$seed"
ACTUAL_DATA_DIR="$data" ACTUAL_SERVER_FILES="$data/server-files" ACTUAL_USER_FILES="$data/user-files" ACTUAL_WEB_ROOT="$web" \
  ACTUAL_PORT="$api" ACTUAL_HOSTNAME=127.0.0.1 NODE_ENV=production node "$app" &
api_pid=$!
for i in $(seq 1 60); do curl -sf "http://127.0.0.1:$api/health" > /dev/null && break; sleep 1; done
node "$here/serve.mjs" "$web" "$port" "$api" &
web_pid=$!
trap 'kill $web_pid $api_pid 2>/dev/null; rm -rf "$data"' TERM INT EXIT
wait $web_pid
