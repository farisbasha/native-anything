#!/usr/bin/env bash
# Builds the {{fromTitle}} original at its pinned commit. Usage: build-original.sh <out-dir>   (leaves the built app in <out-dir>)
# Runs in the judge job (read-only token, no secrets). Third-party code, pinned by SHA: no install scripts.
# The API address both apps read is baked in at build time (WEB_PROOF_API, the address of the mock API if the pair has one).
set -euo pipefail
REPO=TODO(proof)-https://github.com/owner/original-app        # a permissive licence, read from its LICENSE file
PIN=0000000000000000000000000000000000000000                  # TODO(proof): the full 40-character commit SHA
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
export WEB_PROOF_API="${WEB_PROOF_API:-http://127.0.0.1:18095}"
[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"
# TODO(proof): install and build the original the way its README says, with the API address above (for example
#   (cd "$src" && npm ci --ignore-scripts && VITE_API_HOST="$WEB_PROOF_API" npm run build)), then copy the built app:
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/dist/." "$out/"
