#!/usr/bin/env bash
# Builds the Next.js port for `next start`. Usage: build-port.sh <port-source-dir> <out-dir>
# Runs in an unprivileged job (no token, no secrets): the only step that executes the port's own npm scripts. The script comes
# from the judge checkout, never from the port.
# - The mock API does NOT run during the build: every product a page shows must come from a fetch when the page is requested.
# - The pictures and icons of the original are not in this repository: they are taken from the pinned original at build time.
# - <out-dir>/server.tgz holds the built server (.next, production node_modules, public, package.json). An artifact upload
#   drops hidden folders such as .next, so the server travels as one file; start-port.sh unpacks it.
set -euo pipefail
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
REPO=https://github.com/bartosiak/online-tennis-shop   # MIT, see ../LICENSE.md
PIN=f27acb010f5ef6ad77ef9b26c65420231fb87bd3
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git clone -q "$REPO" "$work/original"
git -C "$work/original" checkout -q -f "$PIN"
rm -rf "$src/src/assets" && cp -R "$work/original/frontend/src/assets" "$src/src/assets"
mkdir -p "$src/public" && cp "$work/original/frontend/public/vite.svg" "$src/public/vite.svg"
export NEXT_TELEMETRY_DISABLED=1
# the address the browser uses, inlined at build time (what VITE_BACKEND_URL was); nothing listens there during the build
export NEXT_PUBLIC_API_HOST="${WEB_PROOF_API:-http://127.0.0.1:18095}"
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
  # `next start` needs neither the compiler binaries nor the image library (the port uses no next/image): the archive goes from 131 to 86 MB
  rm -rf node_modules/@next/swc-* node_modules/@img
)
rm -rf "$out" && mkdir -p "$out"
tar -C "$src" -czf "$out/server.tgz" .next node_modules public package.json next.config.mjs
