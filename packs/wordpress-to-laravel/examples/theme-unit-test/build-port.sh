#!/usr/bin/env bash
# Builds the Laravel port into a Docker image. Usage: build-port.sh <port-source-dir> <out-dir>   (leaves <out-dir>/image.tar.gz)
# Runs in an unprivileged job (no token, no secrets): the only step that runs the port's own code (Composer, artisan). The script
# comes from the judge checkout, never from the port. wordpress-to-nextjs's prepare-port.sh puts in the content export of a fresh
# build of the original and the files of the pinned theme and WordPress image (never committed).
# RWA_FRESH=1 (the monthly fresh run): Composer resolves the newest versions the port's ranges allow, the lock file ignored.
# RWA_PREPARED=<dir>: a folder with content/ and public/ of an earlier prepare (the API rig passes its own, so the seeded-defect
# runs do not build the original again). RWA_ORIGINAL_DIST=<dir>: an original build-original.sh already made, exported instead
# of building a fresh one.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
nx="$(cd "$here/../../../wordpress-to-nextjs/examples/theme-unit-test" && pwd)"
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
image="${RWA_PORT_IMAGE:-rwa-wp-laravel}"
work="$(mktemp -d)"
# files a WordPress container wrote belong to its user: remove them through a container when rm cannot
trap 'rm -rf "$work" 2>/dev/null || docker run --rm -v "$work:/w" --entrypoint rm "$(. "$nx/pins.env" && echo "$CLI_IMAGE")" -rf /w/site /w/app || true; rm -rf "$work" 2>/dev/null || true' EXIT
mkdir -p "$work/app"
cp -R "$src/." "$work/app/"
rm -rf "$work/app/vendor" "$work/app/content" "$work/app/public/wp-content" "$work/app/public/wp-includes"
if [ -n "${RWA_PREPARED:-}" ] && [ -d "$RWA_PREPARED/content" ]; then
  cp -R "$RWA_PREPARED/content" "$work/app/content"
  cp -R "$RWA_PREPARED/wp-content" "$RWA_PREPARED/wp-includes" "$work/app/public/"
else
  "$nx/site.sh" build "$work/site"
  "$nx/prepare-port.sh" "$work/app" "$work/site"
  if [ -n "${RWA_PREPARED:-}" ]; then
    mkdir -p "$RWA_PREPARED"
    cp -R "$work/app/content" "$RWA_PREPARED/content"
    cp -R "$work/app/public/wp-content" "$work/app/public/wp-includes" "$RWA_PREPARED/"
  fi
fi
docker build -q -t "$image" --build-context conf="$here/php" --build-arg "RWA_FRESH=${RWA_FRESH:-0}" \
  --build-arg "SITE_URL=$(. "$nx/pins.env" && echo "$ORIGIN")" ${DOCKER_BUILD_FLAGS:-} -f "$here/php/Dockerfile" "$work/app" >/dev/null
# DEBUG (branch wp-laravel/mirror only, never merged): mirror both sides for porting without WordPress at hand
"$nx/site.sh" start "$work/site"
node "$nx/mirror.mjs" http://127.0.0.1:18110 "$nx/urls.json" "$out/mirror-old"
"$nx/site.sh" down
docker run -d --name rwa-mirror-new -p 127.0.0.1:18110:80 "$image" >/dev/null
for i in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:18110/ && break; sleep 1; done
node "$nx/mirror.mjs" http://127.0.0.1:18110 "$nx/urls.json" "$out/mirror-new"
docker logs rwa-mirror-new > "$out/new.log" 2>&1; docker rm -f rwa-mirror-new
rm -rf "$out/mirror-new/assets"; cp "$work/app/content/content.json" "$out/content.json"; exit 0
[ "${RWA_SKIP_SAVE:-0}" = 1 ] && { echo "built: $image"; exit 0; }
rm -f "$out/image.tar.gz"
docker save "$image" | gzip -1 > "$out/image.tar.gz"
echo "built: $image ($(du -h "$out/image.tar.gz" | cut -f1))"
