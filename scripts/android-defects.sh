#!/usr/bin/env bash
# Runs inside the emulator (android-proof.yml, input `defects`): for each planted defect of <config dir>/defects.json, builds the
# port with RWA_DEFECT=<id>, proves only the screen it touches and keeps the result. Then scores them (scripts/android-defects.mjs).
# Env: CI_CONFIG CI_DIR RWA_OUT. The faithful proof of the same run happens before this step, so the references are already there.
set -uo pipefail
export PATH="${ANDROID_HOME:-/usr/local/lib/android/sdk}/platform-tools:$PATH"
cd "$CI_DIR"
RWA="node $GITHUB_WORKSPACE/dist/src/cli.js"
LIST="$CI_DIR/defects.json"
[ -f "$LIST" ] || { echo "no defects.json next to the config"; exit 1; }
BUILD=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.env.CI_CONFIG)).native.build||"")')
D="$RWA_OUT/defects"; mkdir -p "$D"
node "$GITHUB_WORKSPACE/scripts/android-defects.mjs" list "$LIST" | while IFS=$'\t' read -r id screen; do
  echo "::group::defect $id ($screen)"
  mkdir -p "$D/$id"
  if RWA_DEFECT="$id" sh -c "$BUILD" > "$D/$id/build.log" 2>&1; then
    before=$(ls -1d "$RWA_OUT/runs/$screen"/*/ 2>/dev/null | sort -V | tail -1)
    $RWA prove "$screen" --no-build --frames --config "$CI_CONFIG" > "$D/$id/prove.txt" 2>&1 || true
    last=$(ls -1d "$RWA_OUT/runs/$screen"/*/ 2>/dev/null | sort -V | tail -1)
    # no new iteration = the proof stopped before judging (an install failure, a crash): the defect has no result and is
    # scored as an error, never as the earlier (clean) iteration's result
    [ "$last" = "$before" ] && { echo "no new iteration for $id: $(grep -m1 '^error' "$D/$id/prove.txt")"; last=""; }
    [ -n "$last" ] && cp "$last/result.json" "$D/$id/result.json" && cp "$last"/*.png "$D/$id/" 2>/dev/null && cp "$last"/native-elements.json "$last"/frames.txt "$D/$id/" 2>/dev/null
    tail -5 "$D/$id/prove.txt"
  else
    echo "build failed for $id"; tail -20 "$D/$id/build.log"
  fi
  echo "::endgroup::"
done
# the faithful build again, so anything after this step sees the real port
sh -c "$BUILD" > "$D/faithful-rebuild.log" 2>&1 || true
node "$GITHUB_WORKSPACE/scripts/android-defects.mjs" score "$LIST" "$RWA_OUT" --json "$D/defects.json" --md "$D/defects.md" || true
cat "$D/defects.md" >> "${GITHUB_STEP_SUMMARY:-/dev/null}" 2>/dev/null || true
