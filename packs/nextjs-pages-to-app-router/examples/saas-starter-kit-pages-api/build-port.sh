#!/usr/bin/env bash
# Builds the App Router port as a Docker image (the API proof's Dockerfile.new) and saves it into <out-dir> as plain files.
# Usage: build-port.sh <port-source-dir> <out-dir>. Runs in the job with no token: the only step that runs the port's own
# build (npm ci, prisma generate, next build). RWA_FRESH=1 (the monthly fresh run) builds with the newest versions the ranges allow.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
rig="$here/../../../../examples/api-nextjs-pages-to-app-router-pages-api/rig/rig.sh"
src="$(cd "${1:?port source dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
RIG_DIR="$out/rig" RWA_FRESH="${RWA_FRESH:-0}" RWA_RIG_NEW_IMAGE=rwa-npapw-new "$rig" build-new "$src"
docker save rwa-npapw-new | gzip -1 > "$out/port-image.tar.gz"
