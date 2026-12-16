#!/usr/bin/env bash
# Builds the Vite + React original at its pinned commit. Usage: build-original.sh <out-dir>   (leaves the built app in <out-dir>)
# Runs in the judge job (read-only token, no secrets). Third-party code, pinned by SHA: no install scripts.
# The app asks for relative `api/...` URLs that its Vite dev server proxies; a built folder has no proxy, so ONE line is added to
# main.jsx that points axios at the mock API of the pair (the address is WEB_PROOF_API). Nothing else of the original is edited.
set -euo pipefail
REPO=https://github.com/TonyMckes/conduit-realworld-example-app   # MIT, see ../../LICENSE.md
PIN=5e127d8569b300e0a21dc2c20ea680da4967b1aa
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
export WEB_PROOF_API="${WEB_PROOF_API:-http://127.0.0.1:18095}"
[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q -f "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"
main="$src/frontend/src/main.jsx"
# the one recorded change: the base URL of every request (the original relies on the dev proxy for it)
sed -i.bak '1s#^#import axios from "axios"; axios.defaults.baseURL = "'"$WEB_PROOF_API"'/";\n#' "$main"
rm -f "$main.bak"
grep -q "axios.defaults.baseURL = \"$WEB_PROOF_API/\"" "$main"
# the frontend is a workspace of a full-stack repo: install only it (the backend needs a database and native modules)
(cd "$src" && npm ci --silent --no-audit --no-fund --ignore-scripts -w frontend && npm run build --silent -w frontend)
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/frontend/dist/." "$out/"
