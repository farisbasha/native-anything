#!/usr/bin/env bash
# Web to Expo structural check on a hosted runner: the web original in headless Chrome, the Expo port as a DEBUG build on the
# Android emulator loading its bundle from Metro (in-app tree source on). Steps are subcommands so the workflow shows each one:
#   web <ci.json>      clone + build the web original at the pinned commit, capture it twice (web-a, web-b)
#   build <ci.json>    expo prebuild + gradlew assembleDebug (x86_64) of the port
#   run <ci.json>      (emulator up) device size, install, Metro with the tree source, capture twice (native-a, native-b)
#   compare <ci.json>  rwa web compare web-a native-a with the noise runs, writes structural.txt and structural-report.json
# Env: RWA_ROOT (repo checkout), OUT (work folder). Reads the sample from <ci.json> (schema: docs/web-to-expo.md "Hosted emulator").
# Experimental: emulator captures are labelled as such and never mixed with captures from a physical phone.
set -euo pipefail
CMD="${1:?usage: expo-dev-proof.sh web|build|run|compare <ci.json>}"; CFG="${2:?ci.json path}"
ROOT="${RWA_ROOT:-$PWD}"; OUT="${OUT:-${RUNNER_TEMP:-/tmp}/expo-dev-proof}"; mkdir -p "$OUT"
RWA="node $ROOT/dist/src/cli.js"
case "$CFG" in /*) ;; *) CFG="$ROOT/$CFG" ;; esac
[ -f "$CFG" ] || { echo "sample file not found: $CFG"; exit 1; }
cfg() { node -e 'const c=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const v=process.argv[2].split(".").reduce((o,k)=>o?.[k],c);console.log(v??"")' "$CFG" "$1"; }
PORT_DIR="$ROOT/$(cfg port)"; FLOW="$ROOT/$(cfg flow)"

case "$CMD" in
  web)
    rm -rf "$OUT/web-src"; git clone --quiet "$(cfg web.repo)" "$OUT/web-src"
    git -C "$OUT/web-src" checkout --quiet "$(cfg web.sha)"
    # third-party code: install without lifecycle scripts, build on the runner only
    (cd "$OUT/web-src" && sh -c "$(cfg web.install)" && sh -c "$(cfg web.build)")
    for x in a b; do $RWA web capture "$OUT/web-src/$(cfg web.dist)" --flow "$FLOW" --out "$OUT/web-$x"; done ;;
  build)
    cd "$PORT_DIR"
    node -e 'const fs=require("fs");const j=JSON.parse(fs.readFileSync("app.json","utf8"));j.expo.android={...(j.expo.android||{}),package:process.argv[1]};fs.writeFileSync("app.json",JSON.stringify(j,null,2))' "$(cfg androidPackage)"
    npm install --no-audit --no-fund --ignore-scripts
    CI=1 npx expo prebuild -p android --no-install
    cd android && ./gradlew assembleDebug --no-daemon -PreactNativeArchitectures=x86_64 -q
    cp app/build/outputs/apk/debug/app-debug.apk "$OUT/port-debug.apk" ;;
  run)
    export PATH="${ANDROID_HOME:-/usr/local/lib/android/sdk}/platform-tools:$PATH"
    adb shell wm size "$(cfg device.width)x$(cfg device.height)"; adb shell wm density "$(cfg device.density)"
    # The Pixel 6 profile has a camera cutout, which makes the top inset 45 dp; the phones the proof stands for have a 24 dp status bar only.
    adb shell cmd overlay enable com.android.internal.display.cutout.emulation.none || true
    sleep 3
    adb shell wm size; adb shell dumpsys window | grep -m3 -iE "statusBars|displayCutout" || true
    adb install -r "$OUT/port-debug.apk"
    cd "$PORT_DIR"
    # Metro in the foreground of this step's lifetime; only the PID we started is ever stopped
    export CI=1 EXPO_PUBLIC_RWA_TREE=1 EXPO_PUBLIC_RWA_TREE_ENDPOINT=http://127.0.0.1:8099
    # not --host localhost: the emulator's debug build asks 10.0.2.2:8081 (the runner), which needs Metro on all interfaces
    nohup npx expo start --port 8081 > "$OUT/metro.log" 2>&1 &
    METRO_PID=$!
    trap 'kill "$METRO_PID" 2>/dev/null || true' EXIT
    for _ in $(seq 1 120); do grep -q "Waiting on" "$OUT/metro.log" && break; sleep 1; done
    export ANDROID_SERIAL="${ANDROID_SERIAL:-emulator-5554}" RWA_DIST="$ROOT/dist" RWA_TREE=1
    export RWA_APP_PACKAGE="$(cfg androidPackage)" RWA_APP_SCHEME="$(cfg scheme)" RWA_METRO_PORT=8081 RWA_FIELD_NAMES="$(cfg fieldNames)"
    [ -n "$RWA_FIELD_NAMES" ] || RWA_FIELD_NAMES='{}'; export RWA_FIELD_NAMES
    for x in a b; do node "$ROOT/packs/react-web-to-expo/snippets/capture-android.mjs" "$FLOW" "$OUT/native-$x" "$x"; done ;;
  compare)
    cd "$OUT"
    NOISE="--noise web-a,web-b --noise native-a,native-b"
    $RWA web compare web-a native-a $NOISE --out structural-report.json || true
    $RWA web compare web-a native-a $NOISE 2>&1 | tee structural.txt || true ;;
  *) echo "unknown step $CMD"; exit 2 ;;
esac
