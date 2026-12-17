#!/usr/bin/env bash
# Starts the built port with `next start`, in the foreground. Usage: start-port.sh <built-dir> <port>
# <built-dir> holds server.tgz from build-port.sh. The site keeps the original's address (SITE_URL, pins.env ORIGIN), as a real
# move keeps the domain.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dist="$(cd "${1:?built dir}" && pwd)"
port="${2:?port}"
. "$here/pins.env"
run="$(mktemp -d)"
tar -C "$run" -xzf "$dist/server.tgz"
cd "$run"
export SITE_URL="${SITE_URL:-$ORIGIN}" NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production
exec node node_modules/next/dist/bin/next start -p "$port" -H 127.0.0.1
