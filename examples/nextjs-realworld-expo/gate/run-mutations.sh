#!/bin/bash
# Seeded defects: builds each defect of src/rwa-defects.ts into the port (Metro on the box, restarted per defect), captures the
# home state on the phone and compares it with the web original. A check that never fails proves nothing.
# Run it on the Mac that has the phone; Metro is restarted over ssh on the machine that holds the app.
# Usage: ANDROID_SERIAL=<serial> BOX=<user@host> gate/run-mutations.sh <web-ref-dir> <out-dir>
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
WEB_REF="$(cd "$1" && pwd)"
OUT="$2"
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
CLI="${RWA_DIST:-$HERE/../../../dist}/src/cli.js"
: > "$OUT/summary.txt"
for d in missing-text changed-text shifted-block larger-type wrong-text-color; do
  ssh "$BOX" "source ~/rwa-android/env.sh; cd ~/rwa-n2e/app && bash gate/metro.sh $d" > /dev/null
  rm -rf "${OUT:?}/$d"
  RWA_COMPRESSED=1 node "$HERE/capture-android.mjs" "$HERE/../flows/home-only.json" "$OUT/$d" "$d" > "$OUT/$d.log" 2>&1
  node "$CLI" web compare "$WEB_REF" "$OUT/$d" --state home --json --out "$OUT/$d.report.json" > /dev/null 2>&1
  { echo "== $d"; node "$CLI" web compare "$WEB_REF" "$OUT/$d" --state home 2>&1 | grep -v "fix:" | grep -v "role:"; } >> "$OUT/summary.txt"
done
ssh "$BOX" "source ~/rwa-android/env.sh; cd ~/rwa-n2e/app && bash gate/metro.sh" > /dev/null
cat "$OUT/summary.txt"
