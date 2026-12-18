#!/usr/bin/env bash
# Builds the Vue 3 port. Usage: build-port.sh <port-source-dir> <out-dir>   (leaves the built app in <out-dir>)
# Runs in an unprivileged job (no token, no secrets): the only step that executes the port's own npm scripts. The script comes
# from the judge checkout, never from the port. Adapt the two build lines to your toolchain and keep the output a plain folder.
set -euo pipefail
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
export WEB_PROOF_API="${WEB_PROOF_API:-http://127.0.0.1:18095}"
export VITE_API_URL="$WEB_PROOF_API"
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
# the same two Google Fonts links as the original, served from the same local copies
"$(cd "$(dirname "$0")" && pwd)/offline/apply.sh" "$out"
