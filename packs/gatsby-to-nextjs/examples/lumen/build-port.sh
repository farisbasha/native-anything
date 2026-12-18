#!/usr/bin/env bash
# Builds the Next.js port as a static export. Usage: build-port.sh <port-source-dir> <out-dir>   (leaves the built site in <out-dir>)
# Runs in an unprivileged job (no token, no secrets): the only step that executes the port's own npm scripts. The script comes
# from the judge checkout, never from the port.
# The content (markdown, images, config.json) is the original's: it is taken from the pinned original at build time, as a real
# move keeps the content folder. Nothing built by Gatsby is read.
set -euo pipefail
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
REPO=https://github.com/alxshelepenok/lumen   # MIT, see ../LICENSE.md
PIN=e112818e95f28d74846565df380381b8ea534baf
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git clone -q --filter=blob:none --no-checkout "$REPO" "$work/original"
git -C "$work/original" checkout -q -f "$PIN" -- content
rm -rf "$src/content" && cp -R "$work/original/content" "$src/content"
export NEXT_TELEMETRY_DISABLED=1
(
  cd "$src"
  if [ "${RWA_FRESH:-0}" = 1 ]; then
    # monthly fresh re-proof: the newest versions the ranges in package.json allow, lockfile ignored
    rm -f package-lock.json && npm install --silent --no-audit --no-fund
  else
    npm ci --silent --no-audit --no-fund
  fi
  npm run build --silent
)
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/out/." "$out/"
