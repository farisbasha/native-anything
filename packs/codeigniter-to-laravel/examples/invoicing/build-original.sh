#!/usr/bin/env bash
# Builds the original at its pinned commit and seeds it through its own pages. Usage: build-original.sh <out-dir>
# Leaves <out-dir>/app.tgz (the application with its production vendor/, its compiled assets, the branded artwork replaced
# by placeholders, set up) and <out-dir>/seed.sql (the database after the setup wizard and the seed, the single starting point of
# every run on both sides; seed-data.sql holds its rows only, for the port's own schema). Third-party code pinned by SHA. No source edit: configuration comes from ipconfig.php (written from
# the application's own ipconfig.php.example) and environment variables only; the checkout is checked clean.
set -euo pipefail
REPO=https://github.com/InvoicePlane/InvoicePlane   # MIT (LICENSE.txt, with a notice on the name and logo: see PREREG.md)
PIN=aaeea1e4825785c6138fa84be49ac373bac4f0af        # tag v1.7.2
NODE_IMAGE=mirror.gcr.io/library/node:22-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070
here="$(cd "$(dirname "$0")" && pwd)"
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"
test -z "$(git -C "$src" status --porcelain)" || { echo "the original's checkout is not clean" >&2; exit 1; }
img="$("$here/php/image.sh")"
work="$(mktemp -d)"
mkdir -p "$work/app"
git -C "$src" archive "$PIN" | tar -x -C "$work/app"
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$work/app:/app" -w /app "$img" \
  composer install --no-dev --classmap-authoritative --no-progress -q
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -e npm_config_cache=/tmp/npm -v "$work/app:/app" -w /app "$NODE_IMAGE" sh -ec '
  npx -y yarn@1.22.22 install --frozen-lockfile --silent --ignore-engines --non-interactive >/dev/null
  npx -y yarn@1.22.22 build >/dev/null
  rm -rf node_modules'
"$here/orig/overlay.sh" "$work/app"
"$here/orig/ipconfig.sh" "$work/app"
# Seed: the setup wizard, then clients, invoices, payments and quotes entered through the pages, under the frozen clocks; then the
# random values the pages drew are set to fixed ones (orig/fixed-keys.sql), so every build of the pin gives the same database.
dbname="rwa-ci3-build-db-$$"; web="rwa-ci3-build-web-$$"
trap 'docker rm -f "$web" >/dev/null 2>&1 || true; "$here/db.sh" stop "$dbname"' EXIT
"$here/db.sh" start "$dbname" 18198
"$here/orig/env.sh" "$work/env" 18199 18198
docker run -d --name "$web" --network host -u "$(id -u):$(id -g)" -e HOME=/tmp --env-file "$work/env" \
  -v "$work/app:/app" -w /app "$img" php -S 127.0.0.1:18199 >/dev/null
for _ in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:18199/ && break; sleep 0.5; done
"$here/orig/setup.sh" http://127.0.0.1:18199
"$here/orig/seed.sh" http://127.0.0.1:18199
docker exec -i "$dbname" mariadb -uroot -proot ip < "$here/orig/fixed-keys.sql"
"$here/db.sh" dump "$dbname" > "$work/seed.sql"
"$here/db.sh" dump-data "$dbname" > "$work/seed-data.sql"
docker rm -f "$web" >/dev/null
# what the seed left in the application folder (sessions in /tmp of the container, logs) is not part of the build
find "$work/app/application/logs" -name 'log-*.php' -delete
tar -c -z -f "$work/app.tgz" -C "$work/app" .
rm -f "$out/app.tgz" "$out/seed.sql" "$out/seed-data.sql"
mv "$work/app.tgz" "$work/seed.sql" "$work/seed-data.sql" "$out/"
rm -rf "$work"
