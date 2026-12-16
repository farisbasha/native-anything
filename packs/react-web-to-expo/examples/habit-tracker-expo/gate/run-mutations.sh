#!/bin/bash
# Builds each seeded defect into the port, captures the `dashboard` state on the phone and compares it with the web original.
# Usage: ANDROID_SERIAL=<serial> gate/run-mutations.sh <web-ref-dir> <out-dir>   (Metro restartable by gate/metro.sh where it lives;
# set RWA_METRO_CMD to a command that takes the defect name, e.g. an ssh wrapper.)
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
WEB_REF="$(cd "$1" && pwd)"
OUT="$2"
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
CLI="${RWA_DIST:-$HERE/../../../../../dist}/src/cli.js"
touch "$OUT/summary.txt"
for d in ${DEFECTS:-missing-text changed-text link-to-text missing-control shifted-block larger-type wrong-background link-as-button}; do
  "${RWA_METRO_CMD:-$HERE/metro.sh}" "$d" > /dev/null
  rm -rf "${OUT:?}/$d"
  node "$HERE/capture-android.mjs" "$HERE/../flows/dashboard-only.json" "$OUT/$d" "$d" > "$OUT/$d.log" 2>&1
  node "$CLI" web compare "$WEB_REF" "$OUT/$d" --state dashboard --json --out "$OUT/$d.report.json" > /dev/null 2>&1
  { echo "== $d"; node "$CLI" web compare "$WEB_REF" "$OUT/$d" --state dashboard 2>&1; } >> "$OUT/summary.txt"
done
"${RWA_METRO_CMD:-$HERE/metro.sh}" "" > /dev/null
node "$HERE/score-mutations.mjs" "$OUT" "${BASELINE:-}"
