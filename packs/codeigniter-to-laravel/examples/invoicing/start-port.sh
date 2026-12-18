#!/usr/bin/env bash
# Starts the built Laravel port on 127.0.0.1:<port> in the foreground, with its own database on <port>+50: the port creates its
# schema (`php artisan ip:schema`, no `migrations` table), then the original's seed rows are loaded, then it serves, with the same
# environment (orig/env.sh), the same frozen clocks and the same PHP image as the original. Usage: start-port.sh <built-dir> <port>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dist="$(cd "${1:?built dir}" && pwd)"
port="${2:?port}"
db="rwa-ci3-db-$port"
run="$(mktemp -d)"
mkdir -p "$run/app"
tar -C "$run/app" -xzf "$dist/app.tgz"
img="$("$here/php/image.sh")"
"$here/db.sh" start "$db" $((port + 50))
"$here/orig/env.sh" "$run/env" "$port" $((port + 50))
# a server a previous run left behind (its script killed while docker ran in the foreground) is removed first
docker rm -f "rwa-ci3-app-$port" >/dev/null 2>&1 || true
trap 'docker rm -f "rwa-ci3-app-$port" >/dev/null 2>&1 || true; "$here/db.sh" stop "$db"' EXIT
docker run --rm --network host -u "$(id -u):$(id -g)" -e HOME=/tmp --env-file "$run/env" -e LD_PRELOAD= \
  -v "$run/app:/app" -w /app "$img" php artisan ip:schema -q
docker exec -i "$db" mariadb -uroot -proot ip < "$dist/seed-data.sql"
# what reset.sh loads before each capture run: the port's schema and the seed rows, dumped once now
docker exec "$db" sh -c 'mariadb-dump -uroot -proot --skip-dump-date ip > /seed.sql'
docker run --rm --init --name "rwa-ci3-app-$port" --network host -u "$(id -u):$(id -g)" -e HOME=/tmp --env-file "$run/env" -e PHP_CLI_SERVER_WORKERS=4 \
  -v "$run/app:/app" -w /app/public "$img" php -S "127.0.0.1:$port"
