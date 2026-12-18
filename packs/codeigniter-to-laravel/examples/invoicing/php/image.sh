#!/usr/bin/env bash
# Builds the shared PHP image once (tag in RWA_PHP_IMAGE, default rwa-ci3-php). Usage: php/image.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
img="${RWA_PHP_IMAGE:-rwa-ci3-php}"
docker image inspect "$img" >/dev/null 2>&1 || docker build -q -t "$img" "$here" >/dev/null
echo "$img"
