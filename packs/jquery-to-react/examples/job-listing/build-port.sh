#!/usr/bin/env bash
# Builds the React port. Usage: build-port.sh <port-source-dir> <out-dir>   (leaves the built site in <out-dir>)
# Runs in an unprivileged job (no token, no secrets): the only step that executes the port's own npm scripts. The script comes
# from the judge checkout, never from the port. The port ships no photographs: its build puts the same neutral placeholders as the original's build where the carousel
# pictures go
# (placeholders/apply.sh, pinned by sha256; see ../../proof/PREREG.md).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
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
# the port ships no photographs: the placeholders go where the original's pictures are, then the same pinned check runs
mkdir -p "$out/images"
for f in home1.jpg home2.jpg home3.jpg; do [ -f "$out/images/$f" ] || cp "$here/placeholders/$f" "$out/images/$f"; done
"$here/placeholders/apply.sh" "$out/images"
