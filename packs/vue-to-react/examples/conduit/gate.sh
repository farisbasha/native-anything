#!/usr/bin/env bash
# Reproduce the vue-to-react proof on a Linux box (headless Chrome, no display needed).
# Needs: node 22, pnpm, google-chrome or CHROME_BIN, `rwa` built (RWA=path/to/dist/src/cli.js), git.
# Usage: RWA=... CHROME_BIN=... ./gate.sh <workdir>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
RWA="${RWA:?set RWA to dist/src/cli.js}"
PIN=741c215ef0f674f90fcb03c5493a1b3a3a7f1b03   # mutoe/vue3-realworld-example-app, MIT
PORT=${PORT:-18095}
export VITE_API_HOST="http://127.0.0.1:$PORT"

[ -d "$work/vue-src" ] || { git clone -q https://github.com/mutoe/vue3-realworld-example-app "$work/vue-src"; git -C "$work/vue-src" checkout -q $PIN; }
(cd "$work/vue-src" && pnpm install --frozen-lockfile --ignore-scripts >/dev/null && pnpm exec vite build >/dev/null)
(cd "$here/react-conduit" && npm ci --silent && npm run build --silent)

node "$here/mock-api/server.mjs" "$PORT" & mock=$!
trap 'kill $mock' EXIT
sleep 1

for device in galaxy-a22-5g desktop-1280; do
  for side in vue react; do
    dir=$([ $side = vue ] && echo "$work/vue-src/dist" || echo "$here/react-conduit/dist")
    # Two captures of one side must agree to the pixel before they are used (the noise floor). The page links third-party
    # fonts and icons, and a font that arrives late shows up here; retry up to 3 times, then keep the last pair and say so.
    for attempt in 1 2 3; do
      for run in a b; do
        node "$RWA" web capture "$dir" --flow "$here/flow.json" --device $device --out "$work/out/$device/$side-$run" >/dev/null
      done
      if node "$RWA" web compare "$work/out/$device/$side-a" "$work/out/$device/$side-b" --pixel --device $device >/dev/null 2>&1; then break; fi
      echo "noise: $device/$side captures differ (attempt $attempt)" >&2
    done
  done
  # structural (element tree) and replica (pixel) verdicts, original = vue, port = react
  node "$RWA" web compare "$work/out/$device/vue-a" "$work/out/$device/react-a" \
    --noise "$work/out/$device/vue-a,$work/out/$device/vue-b" --noise "$work/out/$device/react-a,$work/out/$device/react-b" \
    --out "$work/out/$device/structural.json" || true
  node "$RWA" web compare "$work/out/$device/vue-a" "$work/out/$device/react-a" --pixel --device $device \
    --diff-dir "$work/out/$device/diff" --out "$work/out/$device/pixel.json" || true
  # strict replica: the noise floor of one browser is 0 px, so any differing pixel is reported
  node "$RWA" web compare "$work/out/$device/vue-a" "$work/out/$device/react-a" --pixel --device $device --max-diff-px 0 \
    --out "$work/out/$device/pixel-strict.json" >/dev/null || true
  # noise floor for pixel mode: the same app against itself
  node "$RWA" web compare "$work/out/$device/vue-a" "$work/out/$device/vue-b" --pixel --device $device --out "$work/out/$device/pixel-noise-vue.json" || true
done
