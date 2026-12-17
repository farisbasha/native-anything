#!/usr/bin/env bash
# Builds the Vite + React original at its pinned commit. Usage: build-original.sh <out-dir>   (leaves the built app in <out-dir>)
# Runs in the judge job (read-only token, no secrets). Third-party code, pinned by SHA: no install scripts.
# No source edit: the app reads its API address from VITE_BACKEND_URL, which is set here to the mock API of the pair.
set -euo pipefail
REPO=https://github.com/bartosiak/online-tennis-shop   # MIT, see ../LICENSE.md
PIN=f27acb010f5ef6ad77ef9b26c65420231fb87bd3
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q -f "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"
test -z "$(git -C "$src" status --porcelain --untracked-files=no)"   # untouched
export VITE_BACKEND_URL="${WEB_PROOF_API:-http://127.0.0.1:18095}"
# the repository is a workspace of a frontend and an Express backend with native modules: install only the frontend
(cd "$src" && npm ci --silent --no-audit --no-fund --ignore-scripts -w frontend && npm run build --silent -w frontend)
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/frontend/dist/." "$out/"
