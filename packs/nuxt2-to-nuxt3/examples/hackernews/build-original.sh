#!/usr/bin/env bash
# Builds the original (nuxt/hackernews, MIT) at its pinned commit as a Docker image, with the API proof's rig.
# Usage: build-original.sh <out-dir>. Runs in the judge job (read-only token, no secrets). The pin lives in
# examples/api-nuxt2-to-nuxt3/pins.env (OLD_SHA=8b4413eb4388c3e0ac31cd53aa339084b604a9bd); this script refuses any other.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
rig="$here/../../../../examples/api-nuxt2-to-nuxt3/rig/rig.sh"
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
grep -q '^OLD_SHA=8b4413eb4388c3e0ac31cd53aa339084b604a9bd$' "$here/../../../../examples/api-nuxt2-to-nuxt3/pins.env"
export RIG_DIR="$out/rig" RWA_RIG_OLD_IMAGE=rwa-n23w-old
"$rig" fetch
"$rig" build-old
echo "original: image rwa-n23w-old, source $RIG_DIR/src/old" > "$out/README.txt"
