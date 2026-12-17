#!/usr/bin/env bash
# Builds the Next.js port for `next start`. Usage: build-port.sh <port-source-dir> <out-dir>
# Runs in an unprivileged job (no token, no secrets): the only step that runs the port's own npm scripts. The script comes from
# the judge checkout, never from the port. prepare-port.sh puts in the export of a fresh build of the original and the files of the
# pinned theme and WordPress image (never committed). <out-dir>/server.tgz holds the built server (.next, production node_modules,
# public, content): an artifact upload drops hidden folders such as .next, so the server travels as one file.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
. "$here/pins.env"
"$here/prepare-port.sh" "$src"
export NEXT_TELEMETRY_DISABLED=1 SITE_URL="${SITE_URL:-$ORIGIN}"
(
  cd "$src"
  if [ "${RWA_FRESH:-0}" = 1 ]; then
    # monthly fresh re-proof: the newest versions the ranges in package.json allow, lockfile ignored
    rm -f package-lock.json && npm install --silent --no-audit --no-fund
  else
    npm ci --silent --no-audit --no-fund
  fi
  npm run build --silent
  npm prune --omit=dev --silent --no-audit --no-fund
  rm -rf node_modules/@next/swc-* node_modules/@img
)
rm -rf "$out" && mkdir -p "$out"
tar -C "$src" -czf "$out/server.tgz" .next node_modules public content package.json next.config.mjs
