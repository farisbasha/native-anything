#!/usr/bin/env bash
# Starts the port for the capture (web-proof.json `portServer`): loads the image build-port.sh saved, then PostgreSQL with the
# seed, the Stripe double and the port, published on <port>. Foreground; SIGTERM stops and removes what it started.
# Usage: start-port.sh <built-dir> <port>
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
rig="$here/../../../../examples/api-nextjs-to-laravel/rig/rig.sh"
dist="$(cd "${1:?built dir}" && pwd)"
export RIG_DIR="$dist/rig" RWA_RIG_PREFIX=rwa-nlw RWA_RIG_NEW_IMAGE=rwa-nlw-new RWA_RIG_PORT_NEW="${2:?port}"
docker image inspect rwa-nlw-new >/dev/null 2>&1 || gunzip -c "$dist/port-image.tar.gz" | docker load >/dev/null
"$rig" certs
trap '"$rig" down; exit 0' TERM INT
"$rig" up-side new || { "$rig" down; exit 1; }
while :; do sleep 2 & wait $!; done
