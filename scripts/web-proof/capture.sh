#!/usr/bin/env bash
# Captures ONE side of a web proof (the original or the port) in headless Chrome, twice per viewport (the second capture is
# the noise pair). Usage: capture.sh <pair-dir> <built-app-dir> <original|port> <out-dir>
#   <pair-dir>   a folder with web-proof.json (docs/web-proofs.md)
#   <out-dir>    gets <device>/<side>-a and <device>/<side>-b, one <state>.png and <state>.tree.json each
# Needs RWA (path of dist/src/cli.js) and Chrome (CHROME_BIN or google-chrome). The mock API of the pair, when it has one, is
# started here on the port web-proof.json names. A side that needs a server (`portServer`, `originalServer`) is started with the
# pair's own script and captured at its address; with `pageChecks` the captures also record the console and the page without JavaScript. Never reads anything from the built app except by loading it in Chrome.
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
server_pid=""
trap 'for p in $server_pid $mock_pid; do kill "$p" 2>/dev/null || true; done' EXIT
if [ -n "$mock" ]; then
  node "$pair/$mock" "$api_port" >/dev/null & mock_pid=$!
  sleep 1
fi
target="$dist"
# A side that needs a server: `portServer` for the port, `originalServer` for an original that cannot be served as files
# (a PHP or other server-rendered site). Both scripts get <built-dir> <port> and run in the foreground.
server="$(cfg "${side}Server.script")"
if [ -n "$server" ]; then
  server_port="$(cfg "${side}Server.port")"
  wait_s="$(cfg "${side}Server.startSeconds")"
  wait_s="${wait_s:-60}"
  "$pair/$server" "$dist" "$server_port" >"$out/server.log" 2>&1 & server_pid=$!
  target="http://127.0.0.1:$server_port"
  for i in $(seq 1 "$wait_s"); do
    kill -0 "$server_pid" 2>/dev/null || { echo "the $side's server stopped:" >&2; tail -20 "$out/server.log" >&2; exit 1; }
    curl -s -o /dev/null "$target/" && break
    [ "$i" = "$wait_s" ] && { echo "the $side's server did not answer on $target" >&2; tail -20 "$out/server.log" >&2; exit 1; }
    sleep 1
  done
fi
# `reset`: a side that writes while it is captured (a sign-in that logs a row, a form that saves) must start every capture run from
# the same data, or the second run of the noise pair differs from the first. `<reset-script> original|port` runs before each run.
reset="$(cfg reset)"
reset_side() {
  [ -z "$reset" ] && return 0
  "$pair/$reset" "$side" >>"$out/reset.log" 2>&1 || { echo "reset of the $side failed:" >&2; tail -20 "$out/reset.log" >&2; exit 1; }
}
extra=()
[ "$(cfg pageChecks.console)" != true ] || extra+=(--console)
[ "$side" != port ] || [ -z "$(cfg pageChecks.withoutJavaScript)" ] || extra+=(--no-js)
for device in $devices; do
  # Two captures of one side must agree to the pixel before they are used (the noise pair). A page that links third-party
  # fonts or icons can differ when one arrives late: retry up to 3 times, then keep the last pair and say so. A pair that
  # still differs widens the pixel budget of the original to its own noise, which the report shows.
  for attempt in 1 2 3; do
    for run in a b; do
      reset_side
      node "$RWA" web capture "$target" --flow "$flow" --device "$device" --out "$out/$device/$side-$run" ${extra[@]+"${extra[@]}"} >/dev/null
    done
    if node "$RWA" web compare "$out/$device/$side-a" "$out/$device/$side-b" --pixel --device "$device" --max-diff-px 0 >/dev/null 2>&1; then break; fi
    echo "noise: $device/$side captures differ (attempt $attempt)" >&2
  done
done
