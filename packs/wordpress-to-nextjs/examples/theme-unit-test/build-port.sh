#!/usr/bin/env bash
# SELF-CHECK BRANCH (never merged): the "port" job builds a second original and leaves, in <out-dir>, the built site (for the
# capture), the content export (export/) and a mirror of every answer of the original (mirror/), so the port can be written
# without WordPress on the developer's machine. RWA_FRESH has no meaning here (nothing to install).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
"$here/site.sh" build "$out"
"$here/site.sh" export "$out" "$out/export"
. "$here/pins.env"
"$here/site.sh" serve "$out" "$ORIGIN_PORT" > "$out.serve.log" 2>&1 & sp=$!
for i in $(seq 1 180); do curl -s -o /dev/null "$ORIGIN/" && break; sleep 1; done
node "$here/mirror.mjs" "$ORIGIN" "$here/urls.json" "$out/mirror"
kill "$sp"; wait "$sp" 2>/dev/null || true
# only the export and the mirror travel: the media files and the built site are not needed again (the capture of this branch is not used)
# the web server wrote some of these files as its own user: delete them as root in the CLI image
docker run --rm --user 0 -v "$out:/o" --entrypoint sh "$CLI_IMAGE" -c "rm -rf /o/export/uploads /o/wp-content /o/db.sql"
du -sh "$out/export" "$out/mirror"
