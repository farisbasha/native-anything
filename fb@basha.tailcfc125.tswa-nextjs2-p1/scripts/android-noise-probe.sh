#!/usr/bin/env bash
# Noise probe (android-proof.yml, input `probe`): how does the ORIGINAL app settle after a cold start on the emulator?
# For each screen and animation scale it cold-starts the original several times and screenshots every second, so a screen
# that settles late (or flips between two looks) shows up as a timeline of image hashes and sizes. Writes
# $RWA_OUT/probe/<scale>-<screen>-<rep>/tNN.png and $RWA_OUT/probe/summary.txt.
# Env: CI_CONFIG CI_DIR RWA_OUT SCREENS (space separated, default "today habit") PROBE_REPS (default 3) PROBE_SECONDS (default 14)
set -uo pipefail
export PATH="${ANDROID_HOME:-/usr/local/lib/android/sdk}/platform-tools:$PATH"
cd "$CI_DIR"
RWA="node $GITHUB_WORKSPACE/dist/src/cli.js"
SER="${ANDROID_SERIAL:-emulator-5554}"
PKG=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.env.CI_CONFIG)).original.bundleId)')
SCHEME=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.env.CI_CONFIG)).original.scheme)')
declare -A ROUTE
for s in $(node -e 'for (const s of JSON.parse(require("fs").readFileSync(process.env.CI_CONFIG)).screens) console.log(s.name+"="+s.route)'); do ROUTE[${s%%=*}]=${s#*=}; done
P="$RWA_OUT/probe"; mkdir -p "$P"; : > "$P/summary.txt"
# one normal capture first: installs the original and seeds its data
$RWA capture --config "$CI_CONFIG" ${SCREENS:-today} || echo "capture exit $?"
for scale in 0 1; do
  for k in window_animation_scale transition_animation_scale animator_duration_scale; do adb -s "$SER" shell settings put global $k $scale; done
  for screen in ${SCREENS:-today habit}; do
    route="${ROUTE[$screen]#/}"
    for rep in $(seq 1 "${PROBE_REPS:-3}"); do
      d="$P/scale$scale-$screen-$rep"; mkdir -p "$d"
      adb -s "$SER" shell am force-stop "$PKG"; adb -s "$SER" logcat -c
      if [ -z "$route" ]; then adb -s "$SER" shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
      else adb -s "$SER" shell am start -a android.intent.action.VIEW -d "$SCHEME://$route" "$PKG" >/dev/null 2>&1; fi
      line="scale=$scale $screen rep=$rep:"
      for t in $(seq 1 "${PROBE_SECONDS:-14}"); do
        sleep 1
        f="$d/t$(printf %02d "$t").png"
        adb -s "$SER" exec-out screencap -p > "$f" 2>/dev/null
        line="$line $(sha1sum "$f" | cut -c1-6)/$(( $(stat -c %s "$f") / 1024 ))k"
      done
      echo "$line" | tee -a "$P/summary.txt"
      adb -s "$SER" logcat -d -v time | grep -iE "ReactNativeJS|Reanimated|FATAL|AndroidRuntime" | tail -40 > "$d/log.txt" || true
    done
  done
done
for k in window_animation_scale transition_animation_scale animator_duration_scale; do adb -s "$SER" shell settings put global $k 0; done
