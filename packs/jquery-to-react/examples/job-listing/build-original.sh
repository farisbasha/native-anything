#!/usr/bin/env bash
# Builds the jQuery original at its pinned commit. Usage: build-original.sh <out-dir>   (leaves the site in <out-dir>)
# Runs in the judge job (read-only token, no secrets). Third-party code, pinned by SHA. The application has no build step: its
# pages, scripts, stylesheets and pictures are the files of public/, served as they are. It talks to json-server at
# http://localhost:3000 (its own README: `json-server --watch db.json`); the proof's mock answers on that address instead, so nothing
# in the checkout is changed. Needs git.
set -euo pipefail
REPO=https://github.com/an-apluss/job-listing   # MIT, see ../LICENSE.md
PIN=fc2b91ef239bc589ccde86f3fb6d8ea33b95a7ad
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q -f "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"
test -z "$(git -C "$src" status --porcelain)"
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/public/." "$out/"
