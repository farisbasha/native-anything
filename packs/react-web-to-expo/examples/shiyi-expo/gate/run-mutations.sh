#!/bin/bash
# Builds each seeded defect into the port, captures the home state on the phone and compares it with the
# web original. Usage: ANDROID_SERIAL=<serial> gate/run-mutations.sh <web-ref-dir> <out-dir>
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
WEB_REF="$(cd "$1" && pwd)"
OUT="$2"
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
CLI="${RWA_DIST:-$HERE/../../../../../dist}/src/cli.js"
: > "$OUT/summary.txt"
for d in missing-text changed-text missing-control extra-text swapped-order shifted-block larger-type smaller-control wrong-text-color wrong-background; do
  "$HERE/metro.sh" "$d" > /dev/null
  rm -rf "${OUT:?}/$d"
  node "$HERE/capture-android.mjs" "$HERE/../flows/home-only.json" "$OUT/$d" "$d" > "$OUT/$d.log" 2>&1
  node "$CLI" web compare "$WEB_REF" "$OUT/$d" --state home --json --out "$OUT/$d.report.json" > /dev/null 2>&1
  { echo "== $d"; node "$CLI" web compare "$WEB_REF" "$OUT/$d" --state home 2>&1; } >> "$OUT/summary.txt"
done
"$HERE/metro.sh" "" > /dev/null
pkill -f "expo start"
node "$HERE/score-mutations.mjs" "$OUT"
