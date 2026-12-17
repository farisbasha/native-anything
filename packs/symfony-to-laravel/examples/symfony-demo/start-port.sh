#!/usr/bin/env bash
# Starts the built Laravel port on 127.0.0.1:<port> in the foreground. Usage: start-port.sh <built-dir> <port>
# A fresh copy every start: the port builds its schema (migrations) and loads the original's rows (seeder), then serves, with
# the same frozen clock and the same PHP image as the original.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dist="$(cd "${1:?built dir}" && pwd)"
port="${2:?port}"
run="$(mktemp -d)"
tar -C "$run" -xzf "$dist/app.tgz"
img="$("$here/php/image.sh")"
exec docker run --rm --init --network host -u "$(id -u):$(id -g)" -e HOME=/tmp \
  -e APP_SECRET=rwa-proof-secret -e PHP_CLI_SERVER_WORKERS=4 -e DB_DATABASE=/app/database/database.sqlite \
  -e FAKETIME="2026-06-01 12:00:00" -e FAKETIME_DONT_RESET=1 \
  -v "$run:/app" -w /app "$img" sh -ec 'php artisan migrate:fresh --seed --force -q
    export LD_PRELOAD=/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1
    exec php -S "127.0.0.1:'"$port"'" -t public public/.rwa-router.php'
