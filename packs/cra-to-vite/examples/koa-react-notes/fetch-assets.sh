#!/usr/bin/env bash
# Usage: fetch-assets.sh <port-source-dir>. The port's binary files (fonts, images, icons) are the original's, byte for byte; to keep
# the pack small they are not copied into port/ but fetched from the original at its pinned commit and checked by sha256
# (port-assets.sha256). Run by build-port.sh and mutants.sh before the build. A file already present must match its hash too.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dir="$(cd "${1:?port source dir}" && pwd)"
RAW=https://raw.githubusercontent.com/johndatserakis/koa-react-notes-web/16036b6f5d8cf270c8ed72cd00377f7ed169ced9
sha() { if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d' ' -f1; }
while read -r want file; do
  [ -n "$file" ] || continue
  if [ ! -f "$dir/$file" ] || [ "$(sha "$dir/$file")" != "$want" ]; then
    mkdir -p "$(dirname "$dir/$file")"
    curl -fsSL "$RAW/$file" -o "$dir/$file.part" && mv "$dir/$file.part" "$dir/$file"
  fi
  [ "$(sha "$dir/$file")" = "$want" ] || { echo "fetch-assets.sh: sha256 mismatch for $file" >&2; exit 1; }
done < "$here/port-assets.sha256"
