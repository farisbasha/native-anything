#!/usr/bin/env bash
# Runs inside the emulator (android-proof.yml): proof (replica), optional noise floor, board, report, optional structural.
# Env: CI_CONFIG CI_DIR RWA_OUT SCREENS NOISE_FLOOR CAPTURES EXTRA_ARGS STRUCTURAL FROM TO EMU_ENV
set -uo pipefail
cd "$CI_DIR"
RWA="node $GITHUB_WORKSPACE/dist/src/cli.js"
TARGET="${SCREENS:-}"; [ -n "$TARGET" ] || TARGET="--all"
$RWA doctor --platform android --config "$CI_CONFIG" || true
$RWA capture --config "$CI_CONFIG" ${SCREENS:+$SCREENS} || echo "capture exit $?"
if [ "${NOISE_FLOOR:-false}" = "true" ]; then
  $RWA parity --noise-floor $TARGET --captures "${CAPTURES:-3}" --config "$CI_CONFIG" || echo "noise floor exit $?"
fi
$RWA parity $TARGET --no-build ${EXTRA_ARGS:-} --config "$CI_CONFIG" || echo "parity exit $? (differences are reported, not a job failure)"
$RWA report --no-gif --config "$CI_CONFIG" || true
$RWA report convert "$RWA_OUT/report/board.json" --config "$CI_CONFIG" --from "$FROM" --to "$TO" \
  $EMU_ENV --out "$RWA_OUT/report/parity-report.v0.json" || true
adb -s "${ANDROID_SERIAL:-emulator-5554}" logcat -d -v time > "$RWA_OUT/report/logcat-full.txt" 2>/dev/null || true
grep -iE "flutter|exception|FATAL|dart|streakly" "$RWA_OUT/report/logcat-full.txt" | tail -400 > "$RWA_OUT/report/logcat.txt" || true
rm -f "$RWA_OUT/report/logcat-full.txt"
if [ -n "${STRUCTURAL:-}" ]; then
  S="$RWA_OUT/structural"; mkdir -p "$S"
  node "$GITHUB_WORKSPACE/$STRUCTURAL" "$S" both || echo "structural capture exit $?"
  $RWA web compare "$S/original" "$S/flutter" --noise "$S/original,$S/original-b" --noise "$S/flutter,$S/flutter-b" \
    --out "$S/structural-report.json" > "$S/structural.txt" 2>&1 || true
  cat "$S/structural.txt"
fi
