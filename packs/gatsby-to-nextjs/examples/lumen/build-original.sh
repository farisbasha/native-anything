#!/usr/bin/env bash
# Builds the Gatsby original (lumen) at its pinned commit as static files. Usage: build-original.sh <out-dir>
# Runs in the judge job (read-only token, no secrets). Third-party code, pinned by SHA and by its lockfile (bun.lockb): bun runs
# install scripts only for the packages on its built-in trusted list (sharp, lmdb, ...), which the build needs.
# Nothing in the original is changed. Every page, feed and image comes from `gatsby build` at the pin.
set -euo pipefail
REPO=https://github.com/alxshelepenok/lumen   # MIT, LICENSE at the pin
PIN=e112818e95f28d74846565df380381b8ea534baf   # 2.0.62, 15 Feb 2026: the last commit before the move to Astro
BUN_VERSION=1.3.9                              # the newest bun on the pin's date; the original's workflow used `latest`
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q -f "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"
[ -x "$src.bun/node_modules/.bin/bun" ] || npm install --silent --no-audit --no-fund --prefix "$src.bun" "bun@$BUN_VERSION"
# One libuv thread: file reads finish in the order they start, so posts with the same date keep one order on every build
# (PREREG.md, amendment 1: with the default thread pool the order changes from build to build on hosted runners).
export PATH="$src.bun/node_modules/.bin:$PATH" GATSBY_TELEMETRY_DISABLED=1 CI=1 UV_THREADPOOL_SIZE=1
(
  cd "$src"
  bun install --frozen-lockfile
  node node_modules/gatsby/cli.js build
)
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/public/." "$out/"
