#!/usr/bin/env bash
# Runs on the hosted macOS runner after the proof (ios-proof.yml, input `defects`): for each planted defect of <config dir>/defects.json,
# rebuilds the port with RWA_DEFECT=<id>, proves only the screen it touches and keeps the result, then scores them
# (scripts/android-defects.mjs, which needs no device; scale 3 px/pt for the iPhone 16 simulator).
# A defect build whose JS bundle equals the faithful one did not take the defect: it is left without a run, so it scores as an error.
# Env: CI_CONFIG CI_DIR REWRITE_ANYTHING_OUT_DIR, plus the original app variable the proof step used.
set -uo pipefail
cd "$CI_DIR"
RWA="node $GITHUB_WORKSPACE/dist/src/cli.js"
OUT="$REWRITE_ANYTHING_OUT_DIR"
LIST="$CI_DIR/defects.json"
[ -f "$LIST" ] || { echo "no defects.json next to the config"; exit 1; }
BUILD=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.env.CI_CONFIG)).native.build||"")')
APP=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.env.CI_CONFIG)).native.app||"")')
bundle_hash() { find "$APP" -maxdepth 1 -name '*.jsbundle' -exec shasum {} \; 2>/dev/null | awk '{print $1}' | sort | tr -d '\n'; }
FAITHFUL=$(bundle_hash)
echo "faithful bundle: ${FAITHFUL:-none}"
D="$OUT/defects"; mkdir -p "$D"
node "$GITHUB_WORKSPACE/scripts/android-defects.mjs" list "$LIST" | while IFS=$'\t' read -r id screen; do
  echo "::group::defect $id ($screen)"
  mkdir -p "$D/$id"
  if ! node -e 'process.exit(JSON.parse(require("fs").readFileSync(process.env.CI_CONFIG)).screens.some((s)=>s.name===process.argv[1])?0:1)' "$screen"; then
    echo "screen $screen is not in this config: not run" | tee "$D/$id/not-run.txt"; echo "::endgroup::"; continue
  fi
  if RWA_DEFECT="$id" REBUILD=1 sh -c "$BUILD" > "$D/$id/build.log" 2>&1; then
    H=$(bundle_hash)
    if [ -z "$H" ] || [ "$H" = "$FAITHFUL" ]; then
      echo "defect $id: the bundle did not change ($H); no run kept" | tee "$D/$id/prove.txt"
    else
      before=$(ls -1d "$OUT/runs/$screen"/*/ 2>/dev/null | sort -V | tail -1)
      $RWA prove "$screen" --no-build --config "$CI_CONFIG" > "$D/$id/prove.txt" 2>&1 || true
      last=$(ls -1d "$OUT/runs/$screen"/*/ 2>/dev/null | sort -V | tail -1)
      # no new iteration = the proof stopped before judging (the app not running after a relaunch, an install failure): the defect
      # has no result and scores as an error, never as the earlier (clean or other defect's) iteration's result
      [ "$last" = "$before" ] && { echo "no new iteration for $id: $(grep -m1 '^error' "$D/$id/prove.txt")"; last=""; }
      [ -n "$last" ] && cp "$last/result.json" "$D/$id/result.json" && cp "$last"/*.png "$D/$id/" 2>/dev/null && cp "$last"/native-hierarchy.json "$last"/frames.txt "$D/$id/" 2>/dev/null
      tail -5 "$D/$id/prove.txt"
    fi
  else
    echo "build failed for $id"; tail -20 "$D/$id/build.log"
  fi
  echo "::endgroup::"
done
# the faithful build again, so anything after this step sees the real port
REBUILD=1 sh -c "$BUILD" > "$D/faithful-rebuild.log" 2>&1 || true
[ "$(bundle_hash)" = "$FAITHFUL" ] || echo "warning: the faithful rebuild has another bundle hash than the first build"
node "$GITHUB_WORKSPACE/scripts/android-defects.mjs" score "$LIST" "$OUT" --scale 3 --json "$D/defects.json" --md "$D/defects.md" || true
cat "$D/defects.md" >> "${GITHUB_STEP_SUMMARY:-/dev/null}" 2>/dev/null || true
