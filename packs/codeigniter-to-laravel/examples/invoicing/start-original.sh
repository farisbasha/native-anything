#!/usr/bin/env bash
# Starts the built original on 127.0.0.1:<port> in the foreground, with its own database on <port>+50 loaded from seed.sql.
# Usage: start-original.sh <built-dir> <port>. Every start unpacks app.tgz into a fresh folder and loads the seed again.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dist="$(cd "${1:?built dir}" && pwd)"
port="${2:?port}"
db="rwa-ci3-db-$port"
run="$(mktemp -d)"
mkdir -p "$run/app"
tar -C "$run/app" -xzf "$dist/app.tgz"
img="$("$here/php/image.sh")"
"$here/db.sh" start "$db" $((port + 50)) "$dist/seed.sql"
docker cp "$dist/seed.sql" "$db:/seed.sql" >/dev/null
"$here/orig/env.sh" "$run/env" "$port" $((port + 50))
# a server a previous run left behind (its script killed while docker ran in the foreground) is removed first
docker rm -f "rwa-ci3-app-$port" >/dev/null 2>&1 || true
trap 'docker rm -f "rwa-ci3-app-$port" >/dev/null 2>&1 || true; "$here/db.sh" stop "$db"' EXIT
docker run --rm --init --name "rwa-ci3-app-$port" --network host -u "$(id -u):$(id -g)" -e HOME=/tmp --env-file "$run/env" -e PHP_CLI_SERVER_WORKERS=4 \
  -v "$run/app:/app" -w /app "$img" php -S "127.0.0.1:$port"
