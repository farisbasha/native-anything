#!/usr/bin/env bash
# Runs on the macOS runner (ios-proof.yml, input `defects`): for each planted defect of <config dir>/defects.json, builds the port with
# RWA_DEFECT=<id>, proves only the screen it touches and keeps the result, then scores them (scripts/android-defects.mjs, shared:
# 3 px per point on an iPhone 16). The faithful proof of the same run happens before this step, so the references are already there.
# Env: CI_CONFIG CI_DIR REWRITE_ANYTHING_OUT_DIR GITHUB_WORKSPACE, and <PFX>_APP for the original (as in the proof step).
set -uo pipefail
cd "$CI_DIR"
RWA="node $GITHUB_WORKSPACE/dist/src/cli.js"
LIST="$CI_DIR/defects.json"
[ -f "$LIST" ] || { echo "no defects.json next to the config"; exit 1; }
BUILD=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.env.CI_CONFIG)).native.build||"")')
OUT="$REWRITE_ANYTHING_OUT_DIR"
D="$OUT/defects"; mkdir -p "$D"
node "$GITHUB_WORKSPACE/scripts/android-defects.mjs" list "$LIST" | while IFS=$'\t' read -r id screen; do
  echo "::group::defect $id ($screen)"
  mkdir -p "$D/$id"
  if RWA_DEFECT="$id" sh -c "$BUILD" > "$D/$id/build.log" 2>&1; then
    $RWA prove "$screen" --no-build --frames --config "$CI_CONFIG" > "$D/$id/prove.txt" 2>&1 || true
    last=$(ls -1d "$OUT/runs/$screen"/*/ 2>/dev/null | sort -V | tail -1)
    [ -n "$last" ] && cp "$last/result.json" "$D/$id/result.json" && cp "$last"/*.png "$D/$id/" 2>/dev/null && cp "$last"/native-hierarchy.json "$last"/frames.txt "$D/$id/" 2>/dev/null
    tail -5 "$D/$id/prove.txt"
  else
    echo "build failed for $id"; tail -20 "$D/$id/build.log"
  fi
  echo "::endgroup::"
done
# the faithful build again, so anything after this step sees the real port
sh -c "$BUILD" > "$D/faithful-rebuild.log" 2>&1 || true
node "$GITHUB_WORKSPACE/scripts/android-defects.mjs" score "$LIST" "$OUT" --scale 3 --json "$D/defects.json" --md "$D/defects.md" || true
cat "$D/defects.md" >> "${GITHUB_STEP_SUMMARY:-/dev/null}" 2>/dev/null || true
