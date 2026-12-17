#!/usr/bin/env bash
# Starts the built Symfony original on 127.0.0.1:<port> in the foreground. Usage: start-original.sh <built-dir> <port>
# Unpacks app.tgz into a fresh folder, so every start has the committed data/database.sqlite as it was in the pin.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dist="$(cd "${1:?built dir}" && pwd)"
port="${2:?port}"
run="$(mktemp -d)"
tar -C "$run" -xzf "$dist/app.tgz"
img="$("$here/php/image.sh")"
exec docker run --rm --init --network host -u "$(id -u):$(id -g)" -e HOME=/tmp \
  -e APP_ENV=prod -e APP_DEBUG=0 -e APP_SECRET=rwa-proof-secret -e PHP_CLI_SERVER_WORKERS=4 -e FAKETIME="2026-06-01 12:00:00" -e FAKETIME_DONT_RESET=1 \
  -e LD_PRELOAD=/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1 \
  -v "$run:/app" -w /app "$img" php -S "127.0.0.1:$port" -t public public/.rwa-router.php
