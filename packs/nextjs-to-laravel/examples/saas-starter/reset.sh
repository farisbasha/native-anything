#!/usr/bin/env bash
# Puts one side back to the seed before each capture run (web-proof.json `reset`). Usage: reset.sh original|port
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
rig="$here/../../../../examples/api-nextjs-to-laravel/rig/rig.sh"
export RWA_RIG_PREFIX=rwa-nlw RWA_RIG_PORT_OLD=18251 RWA_RIG_PORT_NEW=18252
case "${1:?original or port}" in original) "$rig" reset old ;; port) "$rig" reset new ;; *) exit 2 ;; esac
