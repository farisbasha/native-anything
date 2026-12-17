#!/usr/bin/env bash
# Builds the original (nextjs/saas-starter, MIT) at its pinned commit as a Docker image, with the API proof's rig.
# Usage: build-original.sh <out-dir>. Runs in the judge job (read-only token, no secrets). The pin lives in
# examples/api-nextjs-to-laravel/pins.env (OLD_SHA=6e33e58b1e553a41fe22e6b941a7229a002de361); this script refuses any other.
# The image holds the dependencies; `next build` runs when start-original.sh starts it, on the rig's network, because the
# pricing page is prerendered from Stripe and the Stripe double answers only there.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
rig="$here/../../../../examples/api-nextjs-to-laravel/rig/rig.sh"
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
grep -q '^OLD_SHA=6e33e58b1e553a41fe22e6b941a7229a002de361$' "$here/../../../../examples/api-nextjs-to-laravel/pins.env"
export RIG_DIR="$out/rig" RWA_RIG_OLD_IMAGE=rwa-nlw-old
"$rig" fetch
"$rig" build-old
echo "original: image rwa-nlw-old, source $RIG_DIR/src/old" > "$out/README.txt"
