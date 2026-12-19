#!/usr/bin/env bash
# Starts the port for the capture (web-proof.json `portServer`): loads the image build-port.sh saved, then the upstream mock and
# the Nitro server, published on <port>. Foreground; SIGTERM stops and removes what it started.
# Usage: start-port.sh <built-dir> <port>
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
rig="$here/../../../../examples/api-nuxt2-to-nuxt3/rig/rig.sh"
dist="$(cd "${1:?built dir}" && pwd)"
export RIG_DIR="$dist/rig" RWA_RIG_PREFIX=rwa-n23w RWA_RIG_NEW_IMAGE=rwa-n23w-new RWA_RIG_PORT_NEW="${2:?port}"
docker image inspect rwa-n23w-new >/dev/null 2>&1 || gunzip -c "$dist/port-image.tar.gz" | docker load >/dev/null
trap '"$rig" down; exit 0' TERM INT
"$rig" up-side new || { "$rig" down; exit 1; }
while :; do sleep 2 & wait $!; done
