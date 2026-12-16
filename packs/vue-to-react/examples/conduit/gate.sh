#!/usr/bin/env bash
# Reproduce the vue-to-react proof on a Linux box (headless Chrome, no display needed): the same steps the hosted web proof
# runs, one after the other. Needs: node 22, pnpm, git, google-chrome or CHROME_BIN, `rwa` built (RWA=path/to/dist/src/cli.js).
# Usage: RWA=... CHROME_BIN=... ./gate.sh <workdir>
# Result: <workdir>/out/<device>/{structural,pixel,pixel-tolerant,pixel-noise-original}.json and <workdir>/out/parity-report.v0.json
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
RWA="${RWA:?set RWA to dist/src/cli.js}"
tools=(--tool "node=$(node --version)" --tool "chrome=$(${CHROME_BIN:-google-chrome} --version 2>/dev/null | head -1)")
root="$(cd "$here/../../../.." && pwd)"
"$here/build-original.sh" "$work/original-dist"
"$here/build-port.sh" "$here/react-conduit" "$work/port-dist"
"$root/scripts/web-proof/capture.sh" "$here" "$work/original-dist" original "$work/original-captures"
"$root/scripts/web-proof/capture.sh" "$here" "$work/port-dist" port "$work/port-captures"
"$root/scripts/web-proof/compare.sh" "$here" "$work/original-captures" "$work/port-captures" "$work/out" "${tools[@]}"
node "$root/scripts/web-proof-summary.mjs" "$work/out" --allow-fail
