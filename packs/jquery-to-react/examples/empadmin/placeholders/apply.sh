#!/usr/bin/env bash
# Replaces the logo in a built folder's img/ by the committed neutral picture. Usage: apply.sh <img-dir>
# Checks the placeholder's sha256, and that the picture it replaces exists and has the same pixel size.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dir="${1:?img dir}"
sha256() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }
size() { python3 -c 'import struct,sys
d=open(sys.argv[1],"rb").read(); assert d[:8]==b"\x89PNG\r\n\x1a\n"; w,h=struct.unpack(">II",d[16:24]); print(f"{w}x{h}")' "$1"; }
while read -r name hash; do
  test "$(sha256 "$here/$name")" = "$hash"
  test -f "$dir/$name"
  test "$(size "$dir/$name")" = "$(size "$here/$name")"
  cp "$here/$name" "$dir/$name"
done <<'PINS'
icon-hcm.png b5da2d38f429cac0c38bf8fed280717377b30220fdc3ce5a93a17f7835059d39
PINS
