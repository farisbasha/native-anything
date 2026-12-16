#!/usr/bin/env bash
# Builds the Next.js port as a static export. Usage: build-port.sh <port-source-dir> <out-dir>   (leaves the built app in <out-dir>)
# Runs in an unprivileged job (no token, no secrets): the only step that executes the port's own npm scripts. The script comes
# from the judge checkout, never from the port. The two dynamic routes (article/[slug], profile/[username]) list their pages from
# the API at build time, so the mock API of the pair runs for the length of the build (and stops with it).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
export WEB_PROOF_API="${WEB_PROOF_API:-http://127.0.0.1:18095}"
export NEXT_PUBLIC_API_HOST="$WEB_PROOF_API"   # what VITE_API_HOST would be in a Vite app
export NEXT_OUTPUT=export NEXT_TELEMETRY_DISABLED=1
api_port="${WEB_PROOF_API##*:}"
node "$here/mock-api/server.mjs" "$api_port" >/dev/null & mock_pid=$!
trap 'kill "$mock_pid" 2>/dev/null || true' EXIT
sleep 1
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
