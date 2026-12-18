#!/usr/bin/env bash
# Before each capture run (web-proof.json `reset`). Neither side writes anything, so there is nothing to put back; this only
# waits until the side answers. Usage: reset.sh original|port
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
rig="$here/../../../../examples/api-nuxt2-to-nuxt3/rig/rig.sh"
export RWA_RIG_PREFIX=rwa-n23w RWA_RIG_PORT_OLD=18435 RWA_RIG_PORT_NEW=18435
case "${1:?original or port}" in original) "$rig" reset old ;; port) "$rig" reset new ;; *) exit 2 ;; esac
