#!/usr/bin/env bash
# Builds the Vite port. Usage: build-port.sh <port-source-dir> <out-dir>   (leaves the built app in <out-dir>)
# Runs in an unprivileged job (no token, no secrets): the only step that executes the port's own npm scripts. The script comes
# from the judge checkout, never from the port. `npm run build` is `tsc --noEmit && vite build` (rule build.07).
# The API address is VITE_API_URL in the build environment, which Vite reads before .env.production (rules env.01, env.02).
set -euo pipefail
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
export WEB_PROOF_API="${WEB_PROOF_API:-http://127.0.0.1:18095}"
export VITE_API_URL="$WEB_PROOF_API"
# the original's fonts and images, fetched at its pin and checked by sha256 (port-assets.sha256)
"$(cd "$(dirname "$0")" && pwd)/fetch-assets.sh" "$src"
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
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/dist/." "$out/"
# the badge images of the home page are pointed at a closed local port, on both sides (offline/README.md)
"$(cd "$(dirname "$0")" && pwd)/offline/apply.sh" "$out"
