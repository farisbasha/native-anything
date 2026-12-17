#!/usr/bin/env bash
# Runs the whole web proof on this machine: build both apps, capture both twice per viewport, judge, summarise.
# Needs node 22, git, Docker, Chrome (CHROME_BIN), and `rwa` built: RWA=path/to/dist/src/cli.js. Both sides run in Docker (the API proof rig).
# Usage: RWA=... ./gate.sh <workdir>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
RWA="${RWA:?set RWA to dist/src/cli.js}"
root="$(cd "$here/../../../.." && pwd)"
tools=(--tool "node=$(node --version)" --tool "chrome=$(${CHROME_BIN:-google-chrome} --version 2>/dev/null | head -1)")
"$here/build-original.sh" "$work/original-dist"
"$here/build-port.sh" "$here/../../../../examples/api-nextjs-to-laravel/port" "$work/port-dist"
"$root/scripts/web-proof/capture.sh" "$here" "$work/original-dist" original "$work/original-captures"
"$root/scripts/web-proof/capture.sh" "$here" "$work/port-dist" port "$work/port-captures"
"$root/scripts/web-proof/compare.sh" "$here" "$work/original-captures" "$work/port-captures" "$work/out" "${tools[@]}"
node "$root/scripts/web-proof-summary.mjs" "$work/out" --allow-fail
