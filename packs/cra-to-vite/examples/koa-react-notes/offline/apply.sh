#!/usr/bin/env bash
# Usage: apply.sh <built-app-dir>. Run by both build scripts on their output, so both sides change the same way.
# The home page shows fifteen shields.io badges (live star and fork counts, a GitHub and an X logo). A capture must not read the
# network, and live counts would differ from one run to the next. The badge address in the built JavaScript is pointed at a
# closed local port: the images fail at once on both sides and the page shows their alt texts. Nothing else changes.
set -euo pipefail
dir="$(cd "${1:?built app dir}" && pwd)"
n=0
while IFS= read -r -d '' f; do
  c=$( (grep -o 'https://img.shields.io/' "$f" || true) | wc -l | tr -d ' ')
  [ "$c" = 0 ] && continue
  node -e 'const fs=require("fs"),f=process.argv[1];fs.writeFileSync(f,fs.readFileSync(f,"utf8").split("https://img.shields.io/").join("http://127.0.0.1:9/img.shields.io/"))' "$f"
  n=$((n + c))
done < <(find "$dir" -name '*.js' -print0)
# 15 badges; a minified bundle may carry the address more than once per badge, never fewer
[ "$n" -ge 15 ] || { echo "offline/apply.sh: expected the 15 shields.io badge addresses, found $n" >&2; exit 1; }
