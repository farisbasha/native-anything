#!/usr/bin/env bash
# Builds the Angular port. Usage: build-port.sh <port-source-dir> <out-dir>   (leaves the built app in <out-dir>)
# Runs in an unprivileged job (no token, no secrets): the only step that executes the port's own npm scripts. The script comes
# from the judge checkout, never from the port. The API address is baked in with the application builder's `--define`.
set -euo pipefail
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
api="${WEB_PROOF_API:-http://127.0.0.1:18095}"
export NG_CLI_ANALYTICS=false
(
  cd "$src"
  if [ "${RWA_FRESH:-0}" = 1 ]; then
    # monthly fresh re-proof: the newest versions the ranges in package.json allow, lockfile ignored
    rm -f package-lock.json && npm install --silent --no-audit --no-fund
  else
    npm ci --silent --no-audit --no-fund
  fi
  npm run build --silent -- --define "RWA_API='$api'"
)
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/dist/." "$out/"
