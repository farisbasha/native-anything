#!/usr/bin/env bash
# Puts into the port's source folder what it needs from the original and may not commit: the content export of a fresh build of
# the original (content/, the export a real move runs once), the media files (public/wp-content/uploads/), the theme's stylesheet,
# scripts and assets from the pinned theme zip (public/wp-content/themes/), and WordPress's own stylesheets and scripts from the
# pinned WordPress image (public/wp-includes/). Usage: prepare-port.sh <port-source-dir> [<built-original-dir>]
# Needs Docker, node and curl. Leaves no container running.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$(cd "${1:?port source dir}" && pwd)"
. "$here/pins.env"
work="$(mktemp -d)"
trap '"$here/site.sh" down >/dev/null 2>&1 || true; rm -rf "$work" 2>/dev/null || docker run --rm --user 0 -v "$work:/w" --entrypoint rm "$CLI_IMAGE" -rf /w/site /w/site.work' EXIT
site="${2:-}"
if [ -z "$site" ]; then site="$work/site"; "$here/site.sh" build "$site"; fi
rm -rf "$src/content" "$src/public/wp-content" "$src/public/wp-includes"
"$here/site.sh" export "$site" "$src/content"
mkdir -p "$src/public/wp-content/themes" "$src/public/wp-content/uploads" "$src/public/wp-includes"
cp -R "$site/wp-content/themes/$THEME" "$src/public/wp-content/themes/$THEME"
find "$src/public/wp-content/themes/$THEME" -name '*.php' -delete
cp -R "$src/content/uploads/." "$src/public/wp-content/uploads/" && rm -rf "$src/content/uploads"
cid=$(docker create "$WP_IMAGE")
docker cp -q "$cid:/usr/src/wordpress/wp-includes/." "$work/wp-includes/" 2>/dev/null || docker cp "$cid:/usr/src/wordpress/wp-includes/." "$work/wp-includes/"
docker rm "$cid" >/dev/null
for d in css js images blocks; do cp -R "$work/wp-includes/$d" "$src/public/wp-includes/$d"; done
find "$src/public/wp-includes" -name '*.php' -delete
echo "prepared: $src (content/, public/wp-content/, public/wp-includes/)"
