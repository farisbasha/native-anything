#!/usr/bin/env bash
# Captures ONE side of a web proof (the original or the port) in headless Chrome, twice per viewport (the second capture is
# the noise pair). Usage: capture.sh <pair-dir> <built-app-dir> <original|port> <out-dir>
#   <pair-dir>   a folder with web-proof.json (docs/web-proofs.md)
#   <out-dir>    gets <device>/<side>-a and <device>/<side>-b, one <state>.png and <state>.tree.json each
# Needs RWA (path of dist/src/cli.js) and Chrome (CHROME_BIN or google-chrome). The mock API of the pair, when it has one, is
# started here on the port web-proof.json names. Never reads anything from the built app except by loading it in Chrome.
set -euo pipefail
pair="$(cd "${1:?pair dir}" && pwd)"
dist="$(cd "${2:?built app dir}" && pwd)"
side="${3:?original or port}"
out="$(mkdir -p "${4:?out dir}" && cd "$4" && pwd)"
RWA="${RWA:?set RWA to dist/src/cli.js}"
case "$side" in original|port) ;; *) echo "side must be original or port" >&2; exit 2 ;; esac
cfg() { node -e 'const p=JSON.parse(require("fs").readFileSync(process.argv[1]+"/web-proof.json","utf8"));const v=process.argv[2].split(".").reduce((o,k)=>o?.[k],p);console.log(Array.isArray(v)?v.join(" "):v??"")' "$pair" "$1"; }
devices="$(cfg devices)"
flow="$pair/$(cfg flow)"
mock="$(cfg mockApi.script)"
api_port="$(cfg mockApi.port)"
mock_pid=""
if [ -n "$mock" ]; then
  node "$pair/$mock" "$api_port" >/dev/null & mock_pid=$!
  trap '[ -z "$mock_pid" ] || kill "$mock_pid" 2>/dev/null || true' EXIT
  sleep 1
fi
for device in $devices; do
  # Two captures of one side must agree to the pixel before they are used (the noise pair). A page that links third-party
  # fonts or icons can differ when one arrives late: retry up to 3 times, then keep the last pair and say so. A pair that
  # still differs widens the pixel budget of the original to its own noise, which the report shows.
  for attempt in 1 2 3; do
    for run in a b; do
      node "$RWA" web capture "$dist" --flow "$flow" --device "$device" --out "$out/$device/$side-$run" >/dev/null
    done
    if node "$RWA" web compare "$out/$device/$side-a" "$out/$device/$side-b" --pixel --device "$device" --max-diff-px 0 >/dev/null 2>&1; then break; fi
    echo "noise: $device/$side captures differ (attempt $attempt)" >&2
  done
done
