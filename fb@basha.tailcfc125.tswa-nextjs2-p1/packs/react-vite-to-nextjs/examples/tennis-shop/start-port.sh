#!/usr/bin/env bash
# Starts the built port with `next start`, in the foreground. Usage: start-port.sh <built-dir> <port>
# <built-dir> holds server.tgz from build-port.sh. The page server reads the API address when a page is requested.
set -euo pipefail
dist="$(cd "${1:?built dir}" && pwd)"
port="${2:?port}"
run="$(mktemp -d)"
tar -C "$run" -xzf "$dist/server.tgz"
cd "$run"
export API_HOST="${WEB_PROOF_API:-http://127.0.0.1:18095}" NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production
exec node node_modules/next/dist/bin/next start -p "$port" -H 127.0.0.1
