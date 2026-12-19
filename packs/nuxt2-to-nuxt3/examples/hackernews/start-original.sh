#!/usr/bin/env bash
# Starts the original for the capture (web-proof.json `originalServer`): the upstream mock and `nuxt start`, published on <port>.
# Runs in the foreground; SIGTERM stops and removes what it started.
# Usage: start-original.sh <built-dir> <port>
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
rig="$here/../../../../examples/api-nuxt2-to-nuxt3/rig/rig.sh"
export RIG_DIR="$(cd "${1:?built dir}" && pwd)/rig" RWA_RIG_PREFIX=rwa-n23w RWA_RIG_OLD_IMAGE=rwa-n23w-old RWA_RIG_PORT_OLD="${2:?port}"
trap '"$rig" down; exit 0' TERM INT
"$rig" up-side old || { "$rig" down; exit 1; }
while :; do sleep 2 & wait $!; done
