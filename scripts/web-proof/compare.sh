#!/usr/bin/env bash
# Judges a web proof from two folders of captures (data only: no port code runs here). Usage:
#   compare.sh <pair-dir> <original-out> <port-out> <out-dir> [--tool name=version]...
# <original-out> and <port-out> are the <out-dir> of capture.sh for each side. Writes, per viewport, structural.json,
# pixel.json (budget = noise floor of the ORIGINAL), pixel-tolerant.json, pixel-noise-original.json and diff images, then
# <out-dir>/proof-report.v0.json (the ledger format). Exit 0 whatever the verdict: the caller decides (verdict.mjs).
set -euo pipefail
pair="$(cd "${1:?pair dir}" && pwd)"
orig="$(cd "${2:?original captures}" && pwd)"
port="$(cd "${3:?port captures}" && pwd)"
out="$(mkdir -p "${4:?out dir}" && cd "$4" && pwd)"
shift 4
RWA="${RWA:?set RWA to dist/src/cli.js}"
cfg() { node -e 'const p=JSON.parse(require("fs").readFileSync(process.argv[1]+"/web-proof.json","utf8"));const v=process.argv[2].split(".").reduce((o,k)=>o?.[k],p);console.log(Array.isArray(v)?v.join(" "):v??"")' "$pair" "$1"; }
flow="$pair/$(cfg flow)"
nojs="$(cfg pageChecks.withoutJavaScript)"
for device in $(cfg devices); do
  o="$orig/$device"; p="$port/$device"; d="$out/$device"; mkdir -p "$d"
  # structure: the element trees, tolerances from the noise pairs of both sides
  node "$RWA" web compare "$o/original-a" "$p/port-a" --flow "$flow" \
    --noise "$o/original-a,$o/original-b" --noise "$p/port-a,$p/port-b" --out "$d/structural.json" || true
  # replica: the budget of differing pixels is how far the original is from a second capture of itself
  node "$RWA" web compare "$o/original-a" "$p/port-a" --flow "$flow" --pixel --device "$device" \
    --noise "$o/original-a,$o/original-b" --diff-dir "$d/diff" --out "$d/pixel.json" || true
  node "$RWA" web compare "$o/original-a" "$p/port-a" --flow "$flow" --pixel --device "$device" --tolerant --out "$d/pixel-tolerant.json" >/dev/null || true
  node "$RWA" web compare "$o/original-a" "$o/original-b" --flow "$flow" --pixel --device "$device" --tolerant --out "$d/pixel-noise-original.json" >/dev/null || true
  if [ "$(cfg pageChecks.console)" = true ]; then
    node "$RWA" web console "$o/original-a" "$p/port-a" "$p/port-b" --flow "$flow" --out "$d/console.json" || true
  fi
  if [ -n "$nojs" ]; then
    # the original's loaded page against what the port's server sent: the same structure check, JavaScript off on the port
    node "$RWA" web compare "$o/original-a" "$p/port-a/no-js" --state "${nojs// /,}" \
      --noise "$o/original-a,$o/original-b" --out "$d/no-js.json" || true
  fi
done
require=""
[ "$(cfg pageChecks.console)" != true ] || require="console"
[ -z "$nojs" ] || require="${require:+$require,}no-js"
node "$RWA" web report "$out" --flow "$pair/$(cfg flow)" --title "$(cfg title)" \
  --from "$(cfg from.framework)" --to "$(cfg to.framework)" ${require:+--require "$require"} "$@" --out "$out/proof-report.v0.json"
