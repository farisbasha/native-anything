#!/usr/bin/env bash
# Builds the Vue original at its pinned commit. Usage: build-original.sh <out-dir>   (leaves the built app in <out-dir>)
# Runs in the judge job (read-only token, no secrets). The original is third-party code pinned by SHA; install scripts are off.
# Needs node 22, pnpm (corepack) and git. The API host is baked in at build time: the mock API of the pair listens on it.
set -euo pipefail
PIN=741c215ef0f674f90fcb03c5493a1b3a3a7f1b03   # mutoe/vue3-realworld-example-app, MIT
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
export VITE_API_HOST="${WEB_PROOF_API:-http://127.0.0.1:18095}"
[ -d "$src/.git" ] || { git clone -q https://github.com/mutoe/vue3-realworld-example-app "$src"; }
git -C "$src" checkout -q "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"
(cd "$src" && pnpm install --frozen-lockfile --ignore-scripts >/dev/null && pnpm exec vite build >/dev/null)
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/dist/." "$out/"
