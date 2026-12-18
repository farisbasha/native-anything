#!/usr/bin/env bash
# Builds the original (boxyhq/saas-starter-kit, Apache-2.0) at its pinned commit as a Docker image, with the API proof's rig.
# Usage: build-original.sh <out-dir>. Runs in the judge job (read-only token, no secrets). The pin lives in
# examples/api-nextjs-pages-to-app-router-pages-api/pins.env (OLD_SHA=abc9b686823cbfb4973c79bc36fea37a3244be6c); this script refuses any other.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
rig="$here/../../../../examples/api-nextjs-pages-to-app-router-pages-api/rig/rig.sh"
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
grep -q '^OLD_SHA=abc9b686823cbfb4973c79bc36fea37a3244be6c$' "$here/../../../../examples/api-nextjs-pages-to-app-router-pages-api/pins.env"
export RIG_DIR="$out/rig" RWA_RIG_OLD_IMAGE=rwa-npapw-old
"$rig" fetch
"$rig" build-old
echo "original: image rwa-npapw-old, source $RIG_DIR/src/old" > "$out/README.txt"
