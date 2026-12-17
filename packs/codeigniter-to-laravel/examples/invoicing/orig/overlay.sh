#!/usr/bin/env bash
# Replaces the original's branded artwork in an extracted copy by neutral placeholders (placeholders.txt). Usage: overlay.sh <app-dir>
# Both sides serve the overlaid files: the port is built from the same overlaid copy (build-port.sh), so no capture shows the mark.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
app="${1:?app dir}"
sha() { sha256sum "$1" | cut -d' ' -f1; }
grep -v '^#' "$here/placeholders.txt" | while read -r path orig_sha ph ph_sha; do
  [ -n "$path" ] || continue
  [ "$(sha "$app/$path")" = "$orig_sha" ] || { echo "overlay: $path is not the file of the pin" >&2; exit 1; }
  [ "$(sha "$here/placeholders/$ph")" = "$ph_sha" ] || { echo "overlay: placeholder $ph changed" >&2; exit 1; }
  cp "$here/placeholders/$ph" "$app/$path"
done
echo "overlay: branded artwork replaced"
