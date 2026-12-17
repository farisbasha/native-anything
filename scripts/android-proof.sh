#!/usr/bin/env bash
# Runs inside the emulator (android-proof.yml): proof (replica), optional noise floor, board, report, optional structural.
# Env: CI_CONFIG CI_DIR RWA_OUT SCREENS NOISE_FLOOR CAPTURES EXTRA_ARGS STRUCTURAL FROM TO EMU_ENV
set -uo pipefail
export PATH="${ANDROID_HOME:-/usr/local/lib/android/sdk}/platform-tools:$PATH"
cd "$CI_DIR"
RWA="node $GITHUB_WORKSPACE/dist/src/cli.js"
TARGET="${SCREENS:-}"; [ -n "$TARGET" ] || TARGET="--all"
$RWA doctor --platform android --config "$CI_CONFIG" || true
$RWA capture --config "$CI_CONFIG" ${SCREENS:+$SCREENS} || echo "capture exit $?"
if [ "${NOISE_FLOOR:-false}" = "true" ]; then
  $RWA prove --noise-floor $TARGET --captures "${CAPTURES:-3}" --config "$CI_CONFIG" || echo "noise floor exit $?"
fi
$RWA prove $TARGET --no-build ${EXTRA_ARGS:-} --config "$CI_CONFIG" || echo "proof exit $? (differences are reported, not a job failure)"
$RWA report --no-gif --config "$CI_CONFIG" || true
$RWA report convert "$RWA_OUT/report/board.json" --config "$CI_CONFIG" --from "$FROM" --to "$TO" \
  $EMU_ENV --out "$RWA_OUT/report/proof-report.v0.json" || true
# Debug aid: relaunch the port on the last route and keep its log, so a blank screen can be explained
PKG=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.env.CI_CONFIG)).native.bundleId)')
SER="${ANDROID_SERIAL:-emulator-5554}"
{
  adb -s "$SER" shell am force-stop "$PKG"; adb -s "$SER" logcat -c
  adb -s "$SER" shell am start -W -n "$PKG/.MainActivity" --es RwaRoute /habit/h1; sleep 10
  adb -s "$SER" logcat -d -v time | grep -iE "flutter|exception|FATAL|dart|ReactNative|$PKG|AndroidRuntime" | tail -300
} > "$RWA_OUT/report/logcat.txt" 2>&1 || true
if [ -n "${STRUCTURAL:-}" ]; then
  S="$RWA_OUT/structural"; mkdir -p "$S"
  node "$GITHUB_WORKSPACE/$STRUCTURAL" "$S" both || echo "structural capture exit $?"
  $RWA web compare "$S/original" "$S/flutter" --noise "$S/original,$S/original-b" --noise "$S/flutter,$S/flutter-b" \
    --out "$S/structural-report.json" > "$S/structural.txt" 2>&1 || true
  cat "$S/structural.txt"
fi
