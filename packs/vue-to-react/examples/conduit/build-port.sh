#!/usr/bin/env bash
# Builds the React port. Usage: build-port.sh <port-source-dir> <out-dir>   (leaves the built app in <out-dir>)
# Runs in an unprivileged job (no token, no secrets): this is the only step that executes the port's own npm scripts.
# The script itself comes from the judge checkout, never from the port. The output is plain files; nothing is run from them
# except by loading them in a browser in a later unprivileged job.
set -euo pipefail
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
export VITE_API_HOST="${WEB_PROOF_API:-http://127.0.0.1:18095}"
(
  cd "$src"
  if [ "${RWA_FRESH:-0}" = 1 ]; then
    # monthly fresh re-proof: the newest versions the ranges in package.json allow, lockfile ignored
    rm -f package-lock.json && npm install --silent --no-audit --no-fund
  else
    npm ci --silent
  fi
  npm run build --silent
)
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/dist/." "$out/"
