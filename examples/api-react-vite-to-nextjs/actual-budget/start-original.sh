#!/usr/bin/env bash
# Starts the original: Actual's own sync-server (API and budget files, fresh from seed.tgz at every start) behind serve.mjs, which
# serves the Vite build with the sync-server's headers. Usage: start-original.sh <built-dir> <port>. Stops both on SIGTERM.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dist="$(cd "${1:?built dir}" && pwd)"
port="${2:?port}"
exec bash "$here/run-sides.sh" "$dist/web" "$port" "$dist/seed.tgz" "$dist.src/packages/sync-server/build/app.js"
