#!/usr/bin/env bash
# Builds the jQuery original at its pinned commit. Usage: build-original.sh <out-dir>   (leaves the site in <out-dir>)
# Runs in the judge job (read-only token, no secrets). Third-party code, pinned by SHA. The application has no build step: its
# pages, scripts, stylesheets and pictures are the files of public/, served as they are. It talks to json-server at
# http://localhost:3000 (its own README: `json-server --watch db.json`); the proof's mock answers on that address instead.
#
# Photographs of people are not captured: the three carousel photos (public/images/home1-3.jpg, 688 x 365 JPEG) are replaced in the
# served folder (never in the checkout) by neutral pictures of the same file name, size and format (placeholders/, pinned below);
# the port's build uses the same three files. Layout, size and position are still compared; only the photo content is not.
# Needs git and python3.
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
here="$(cd "$(dirname "$0")" && pwd)"
"$here/placeholders/apply.sh" "$out/images"
