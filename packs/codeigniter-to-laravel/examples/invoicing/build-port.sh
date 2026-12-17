#!/usr/bin/env bash
# Builds the Laravel port. Usage: build-port.sh <port-source-dir> <out-dir>   (leaves <out-dir>/app.tgz and <out-dir>/seed-data.sql)
# The only step that runs the port's own code (Composer scripts). It also takes from the original's pinned build what the port
# does not port (port/build/take-from-original.sh: the compiled assets with the placeholders, the English language lines, the
# country names) and the original's seed rows, which the port loads into its own schema.
# RWA_ORIGINAL_DIST: a folder build-original.sh already made for this pin (the API rig passes its own); otherwise it is built here.
# RWA_FRESH=1 (the monthly fresh run): Composer resolves the newest versions the port's ranges allow, the lock file ignored.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
work="$(mktemp -d)"
if [ -n "${RWA_ORIGINAL_DIST:-}" ] && [ -f "$RWA_ORIGINAL_DIST/app.tgz" ]; then
  orig_dist="$RWA_ORIGINAL_DIST"
else
  "$here/build-original.sh" "$work/original"
  orig_dist="$work/original"
fi
mkdir -p "$work/orig" "$work/app"
tar -C "$work/orig" -xzf "$orig_dist/app.tgz"
cp -R "$src/." "$work/app/"
rm -rf "$work/app/vendor"
sh "$work/app/build/take-from-original.sh" "$work/orig" "$work/app"
img="$("$here/php/image.sh")"
install='composer install --no-dev --classmap-authoritative --no-progress --no-interaction -q'
if [ "${RWA_FRESH:-}" = 1 ]; then install='composer update --no-dev --classmap-authoritative --no-progress --no-interaction -q'; fi
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$work/app:/app" -w /app "$img" sh -ec "$install && php artisan view:cache -q"
chmod -R a+rwX "$work/app/storage" "$work/app/bootstrap/cache"
rm -f "$out/app.tgz" "$out/seed-data.sql"
tar -C "$work/app" -czf "$out/app.tgz" .
cp "$orig_dist/seed-data.sql" "$out/seed-data.sql"
rm -rf "$work"
