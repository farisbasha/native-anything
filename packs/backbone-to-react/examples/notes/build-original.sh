#!/usr/bin/env bash
# Builds the Backbone.js original at its pinned commit. Usage: build-original.sh <out-dir>   (leaves the built app in <out-dir>)
# Runs in the judge job (read-only token, no secrets). Third-party code, pinned by SHA. Needs git and bash only.
#
# The application is `notes-rest/app` of ryan-roemer/backbone-testing (the "Notes" application of the book "Backbone.js Testing",
# REST variant). It has no build step: index.html loads its scripts (Backbone 1.1.2, Underscore 1.6.0, jQuery 2.1.0, Bootstrap 3.1.1,
# Showdown 0.3.1) and its stylesheets from the folder, so the folder is the built application.
#
# One line of the checkout is replaced, nothing else: the collection's `url: "/api/notes"` (the same-origin Express server of the
# repository, `notes-rest/server.js`, which needs MongoDB) points at the offline mock of the pair (mock-api/server.mjs), which answers
# the same five routes with the same shapes.
set -euo pipefail
REPO=https://github.com/ryan-roemer/backbone-testing   # MIT, LICENSE.txt at the pin, see ../LICENSE.md
PIN=b0a43817638dd94ae665d6e0bd78f329db07cd74
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
api="${WEB_PROOF_API:-http://127.0.0.1:18095}"

[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q -f "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"

coll="$src/notes-rest/app/js/app-rest/collections/notes.js"
sed -i.bak "s#url: \"/api/notes\"#url: \"$api/api/notes\"#" "$coll"
grep -q "url: \"$api/api/notes\"" "$coll"
rm -f "$coll.bak"

rm -rf "$out" && mkdir -p "$out" && cp -R "$src/notes-rest/app/." "$out/"
