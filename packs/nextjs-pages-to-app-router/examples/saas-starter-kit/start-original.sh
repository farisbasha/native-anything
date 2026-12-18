#!/usr/bin/env bash
# Starts the original for the capture (web-proof.json `originalServer`): PostgreSQL, the original's migrations, the seed and
# `next start`, published on <port>. Runs in the foreground; SIGTERM stops and removes what it started.
# Usage: start-original.sh <built-dir> <port>
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
rig="$here/../../../../examples/api-nextjs-pages-to-app-router/rig/rig.sh"
export RIG_DIR="$(cd "${1:?built dir}" && pwd)/rig" RWA_RIG_PREFIX=rwa-npaw RWA_RIG_OLD_IMAGE=rwa-npaw-old RWA_RIG_PORT_OLD="${2:?port}"
trap '"$rig" down; exit 0' TERM INT
"$rig" up-side old || { "$rig" down; exit 1; }
while :; do sleep 2 & wait $!; done
