#!/usr/bin/env bash
# Web to Expo structural check on a hosted runner: the web original in headless Chrome, the Expo port as a DEBUG build on the
# Android emulator loading its bundle from Metro (in-app tree source on). Steps are subcommands so the workflow shows each one:
#   web <ci.json>      clone + build the web original at the pinned commit, capture it twice (web-a, web-b)
#   build <ci.json>    expo prebuild + gradlew assembleDebug (x86_64) of the port
#   run <ci.json>      (emulator up) device size, install, Metro with the tree source, capture twice (native-a, native-b)
#   defects <ci.json>  (emulator up, after run) every defect of defects.json next to ci.json: edit the port, capture its state, undo
#   launch <ci.json>   (emulator up) the porter's launch step: the port only, every route of the flow, screenshots + opens.json
#   compare <ci.json>  rwa web compare web-a native-a with the noise runs, writes structural.txt and structural-report.json
# Env: RWA_ROOT (repo checkout), OUT (work folder). Reads the sample from <ci.json> (schema: docs/web-to-expo.md "Hosted emulator").
# Experimental: emulator captures are labelled as such and never mixed with captures from a physical phone.
set -euo pipefail
CMD="${1:?usage: expo-dev-proof.sh web|build|run|launch|defects|compare <ci.json>}"; CFG="${2:?ci.json path}"
ROOT="${RWA_ROOT:-$PWD}"; OUT="${OUT:-${RUNNER_TEMP:-/tmp}/expo-dev-proof}"; mkdir -p "$OUT"
RWA="node $ROOT/dist/src/cli.js"
case "$CFG" in /*) ;; *) CFG="$ROOT/$CFG" ;; esac
[ -f "$CFG" ] || { echo "sample file not found: $CFG"; exit 1; }
cfg() { node -e 'const c=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));const v=process.argv[2].split(".").reduce((o,k)=>o?.[k],c);console.log(v&&typeof v==="object"?JSON.stringify(v):v??"")' "$CFG" "$1"; }
PORT_DIR="$ROOT/$(cfg port)"; FLOW="$ROOT/$(cfg flow)"

# Android draws sans-serif and system-ui in Roboto; a Linux runner would draw the web original in DejaVu or Noto, which are 10-20% wider,
# so every line would break and measure differently for a reason that has nothing to do with the port. Chrome gets Roboto too.
web_fonts() {
  command -v apt-get >/dev/null && sudo apt-get install -y --no-install-recommends fonts-roboto >/dev/null
  mkdir -p "$HOME/.config/fontconfig"
  # Chrome on Linux resolves system-ui and ui-sans-serif (Tailwind's default stack) through fontconfig's "sans" pattern, not through an
  # alias of the CSS name: prepend Roboto to every one of the generic names (checked: system-ui 178 -> 165 px wide, same as Roboto).
  {
    echo '<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig>'
    for f in sans sans-serif system-ui; do
      echo "<match target=\"pattern\"><test name=\"family\" qual=\"any\"><string>$f</string></test><edit name=\"family\" mode=\"prepend\" binding=\"strong\"><string>Roboto</string></edit></match>"
    done
    echo '</fontconfig>'
  } > "$HOME/.config/fontconfig/fonts.conf"
  fc-cache -f >/dev/null 2>&1 || true
  echo "web font: $(fc-match system-ui)"
}

# Metro with the tree source for the port as it is on disk now, and the environment of the capture script. CI=1 turns file watching off, so
# every change of the source needs a new Metro. Only the PID we started is ever stopped.
start_metro() {
  cd "$PORT_DIR"
  export CI=1 EXPO_PUBLIC_RWA_TREE=1 EXPO_PUBLIC_RWA_TREE_ENDPOINT=http://127.0.0.1:8099
  # the clock and the random seed of the web driver (src/modes/app/drivers/web/capture.ts); a port that installs snippets/determinism.ts uses them
  export EXPO_PUBLIC_RWA_NOW=2026-03-02T09:00:00.000Z EXPO_PUBLIC_RWA_SEED=20260302
  # not --host localhost: the emulator's debug build asks 10.0.2.2:8081 (the runner), which needs Metro on all interfaces
  # a session of its own: npx starts a shell, the shell starts Metro, and Metro its workers. Stopping the group stops them all.
  setsid npx expo start --port 8081 > "$1" 2>&1 &
  METRO_PID=$!
  trap 'stop_metro' EXIT
  for _ in $(seq 1 120); do grep -q "Waiting on" "$1" && break; sleep 1; done
  export ANDROID_SERIAL="${ANDROID_SERIAL:-emulator-5554}" RWA_DIST="$ROOT/dist" RWA_TREE=1
  export RWA_APP_PACKAGE="$(cfg androidPackage)" RWA_APP_SCHEME="$(cfg scheme)" RWA_METRO_PORT=8081 RWA_FIELD_NAMES="$(cfg fieldNames)" RWA_WEB_DEVICE="$(cfg web.device)"
  [ -n "$RWA_FIELD_NAMES" ] || RWA_FIELD_NAMES='{}'; export RWA_FIELD_NAMES
}
stop_metro() {
  [ -n "${METRO_PID:-}" ] || return 0
  # only the process group we started (its id is the PID of setsid), then wait for the port
  local g=$METRO_PID; METRO_PID=
  kill -TERM -- "-$g" 2>/dev/null || true
  for i in $(seq 1 30); do
    (exec 3<>/dev/tcp/127.0.0.1/8081) 2>/dev/null || return 0
    [ "$i" != 10 ] || kill -KILL -- "-$g" 2>/dev/null || true
    sleep 1
  done
  echo "Metro still holds port 8081"; return 1
}
CAPTURE="$ROOT/packs/react-web-to-expo/snippets/capture-android.mjs"

case "$CMD" in
  web)
    web_fonts
    rm -rf "$OUT/web-src"; git clone --quiet "$(cfg web.repo)" "$OUT/web-src"
    git -C "$OUT/web-src" checkout --quiet "$(cfg web.sha)"
    # third-party code: install without lifecycle scripts, build on the runner only
    (cd "$OUT/web-src" && sh -c "$(cfg web.install)" && sh -c "$(cfg web.build)")
    # a state that cannot be reached is written down and fails the comparison; the others are still captured
    # the browser window is the size of the app area on the device that runs the port (`web.device`, default the A22 phone)
    DEVICE="$(cfg web.device)"; DEVICE="${DEVICE:-galaxy-a22-5g}"; echo "web device: $DEVICE"
    for x in a b; do $RWA web capture "$OUT/web-src/$(cfg web.dist)" --flow "$FLOW" --device "$DEVICE" --out "$OUT/web-$x" || echo "web-$x: not every state was captured"; done ;;
  build)
    cd "$PORT_DIR"
    node -e 'const fs=require("fs");const j=JSON.parse(fs.readFileSync("app.json","utf8"));j.expo.android={...(j.expo.android||{}),package:process.argv[1]};fs.writeFileSync("app.json",JSON.stringify(j,null,2))' "$(cfg androidPackage)"
    npm install --no-audit --no-fund --ignore-scripts
    CI=1 npx expo prebuild -p android --no-install
    # Gradle resolves plugins from the public plugin portals; a failed download is retried (the build itself is deterministic)
    cd android
    # Gradle remembers "not found", so a plain retry fails again at once: a retry asks the portals again
    refresh=
    for try in 1 2 3 4 5; do
      ./gradlew assembleDebug --no-daemon -PreactNativeArchitectures=x86_64 -q $refresh && break
      refresh=--refresh-dependencies
      if [ "$try" = 5 ]; then
        # say why: the HTTP answers of the last try (Gradle only says "not found")
        ./gradlew assembleDebug --no-daemon -PreactNativeArchitectures=x86_64 --info 2>&1 | grep -iE "status code|HTTP/|Could not (GET|HEAD)|refused|timed out" | sort | uniq -c | head -20 || true
        echo "gradle failed 5 times"; exit 1
      fi
      pause=$((try * 45)) # the portals are sometimes away for a minute or two
      echo "gradle failed (try $try), retrying in $pause s"; sleep "$pause"
    done
    cp app/build/outputs/apk/debug/app-debug.apk "$OUT/port-debug.apk" ;;
  run)
    export PATH="${ANDROID_HOME:-/usr/local/lib/android/sdk}/platform-tools:$PATH"
    adb shell wm size "$(cfg device.width)x$(cfg device.height)"; adb shell wm density "$(cfg device.density)"
    adb shell wm size; adb shell wm density
    # the insets of the app area, to check `web.device` against (the web window must be the height between them)
    mkdir -p "$OUT/native-a"; adb shell dumpsys window 2>/dev/null | grep -iE "InsetsSource|mStableInsets|statusBars|navigationBars|systemGestures" | head -40 > "$OUT/native-a/device-insets.txt" || true
    adb install -r "$OUT/port-debug.apk"
    start_metro "$OUT/metro.log"
    adb shell cmd uimode night no >/dev/null 2>&1 || true # light, like the web driver
    # the zone of the web driver, so that a date formatted by the port is the same day
    adb shell cmd alarm set-timezone UTC >/dev/null 2>&1 || true; echo "emulator time zone: $(adb shell getprop persist.sys.timezone)"
    for x in a b; do node "$CAPTURE" "$FLOW" "$OUT/native-$x" "$x" || echo "native-$x: not every state was captured"; done ;;
  launch)
    # the porter's launch step: the port only, every route of the flow opened once, screenshots and opens.json; no original, no comparison
    export PATH="${ANDROID_HOME:-/usr/local/lib/android/sdk}/platform-tools:$PATH"
    adb shell wm size "$(cfg device.width)x$(cfg device.height)"; adb shell wm density "$(cfg device.density)"
    adb install -r "$OUT/port-debug.apk"
    start_metro "$OUT/metro.log"
    adb shell cmd uimode night no >/dev/null 2>&1 || true
    adb shell cmd alarm set-timezone UTC >/dev/null 2>&1 || true
    mkdir -p "$OUT/launch"
    RWA_LAUNCH_ONLY=1 node "$CAPTURE" "$FLOW" "$OUT/launch" launch || echo "not every route opened (see launch/opens.md)" ;;
  defects)
    export PATH="${ANDROID_HOME:-/usr/local/lib/android/sdk}/platform-tools:$PATH"
    LIST="$(dirname "$CFG")/defects.json"; TOOL="$ROOT/scripts/expo-defects.mjs"; mkdir -p "$OUT/defects"
    while IFS=$'\t' read -r id state <&9; do
      d="$OUT/defects/$id"; mkdir -p "$d"
      node "$TOOL" apply "$LIST" "$PORT_DIR" "$id" "$OUT/defect-original"
      node "$TOOL" flow "$FLOW" "$state" "$OUT/defect-flow.json"
      start_metro "$d/metro.log"
      # a defect that could not be captured stays without files: the score reports it as an error
      timeout 240 node "$CAPTURE" "$OUT/defect-flow.json" "$d" "$id" </dev/null > "$d/capture.log" 2>&1 && echo "captured $id" || { echo "NOT captured: $id"; tail -5 "$d/capture.log"; }
      stop_metro
      node "$TOOL" revert "$LIST" "$PORT_DIR" "$id" "$OUT/defect-original"
    done 9< <(node "$TOOL" list "$LIST")
    (cd "$ROOT" && node "$TOOL" score "$LIST" "$OUT" --json "$OUT/defects.json" | tee "$OUT/defects.md") || true ;;
  compare)
    cd "$OUT"
    NOISE="--noise web-a,web-b --noise native-a,native-b"
    $RWA web compare web-a native-a --flow "$FLOW" $NOISE --out structural-report.json || true
    $RWA web compare web-a native-a --flow "$FLOW" $NOISE 2>&1 | tee structural.txt || true ;;
  *) echo "unknown step $CMD"; exit 2 ;;
esac
