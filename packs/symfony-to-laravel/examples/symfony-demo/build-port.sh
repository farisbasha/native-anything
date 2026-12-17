#!/usr/bin/env bash
# Builds the Laravel port. Usage: build-port.sh <port-source-dir> <out-dir>   (leaves <out-dir>/app.tgz)
# The only step that runs the port's own code (Composer scripts). It also builds the original at its pinned commit (the same
# build-original.sh) to take what the port does not port: the compiled front-end, the icons, the translation catalogues and the
# shipped data (port/build/take-from-original.sh, PREREG.md "Not counted").
# RWA_FRESH=1 (the monthly fresh run): Composer resolves the newest versions the port's ranges allow, the lock file ignored.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
work="$(mktemp -d)"
# RWA_ORIGINAL_APP: an app.tgz build-original.sh already made for this pin (the API rig passes its own, so the seeded-defect
# runs do not build the original again); otherwise build it here.
if [ -n "${RWA_ORIGINAL_APP:-}" ] && [ -f "$RWA_ORIGINAL_APP" ]; then
  mkdir -p "$work/original" && cp "$RWA_ORIGINAL_APP" "$work/original/app.tgz"
else
  "$here/build-original.sh" "$work/original"
fi
mkdir -p "$work/orig" "$work/app"
tar -C "$work/orig" -xzf "$work/original/app.tgz"
cp -R "$src/." "$work/app/"
rm -rf "$work/app/vendor"
sh "$work/app/build/take-from-original.sh" "$work/orig" "$work/app"
cp "$here/php/router.php" "$work/app/public/.rwa-router.php"
img="$("$here/php/image.sh")"
install='composer install --no-dev --classmap-authoritative --no-progress --no-interaction -q'
if [ "${RWA_FRESH:-}" = 1 ]; then install='composer update --no-dev --classmap-authoritative --no-progress --no-interaction -q'; fi
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -v "$work/app:/app" -w /app "$img" sh -ec "$install && php artisan view:cache -q"
rm -f "$out/app.tgz"
tar -C "$work/app" -czf "$out/app.tgz" .
rm -rf "$work"
