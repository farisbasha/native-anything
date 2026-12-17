#!/usr/bin/env bash
# Replaces the photographs in a built folder's images/ by the committed neutral pictures. Usage: apply.sh <images-dir>
# Checks each placeholder's sha256, and that the picture it replaces exists and has the same pixel size, so the page lays out
# exactly as with the photo. Used by build-original.sh and build-port.sh.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dir="${1:?images dir}"
sha256() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }
size() { python3 -c 'import struct,sys
d=open(sys.argv[1],"rb").read(); i=2
while i < len(d):
    m=d[i+1]; n=struct.unpack(">H",d[i+2:i+4])[0]
    if m in (0xC0,0xC1,0xC2): h,w=struct.unpack(">HH",d[i+5:i+9]); print(f"{w}x{h}"); break
    i+=2+n' "$1"; }
while read -r name hash; do
  test "$(sha256 "$here/$name")" = "$hash"
  test -f "$dir/$name"
  test "$(size "$dir/$name")" = "$(size "$here/$name")"
  cp "$here/$name" "$dir/$name"
done <<'PINS'
home1.jpg 6c44230402baa0b69a2838e0057ff41740875222240dc3855c0897fa6996ad45
home2.jpg 021fb26f29b4375d9668c128530acab0583d5d2046675c156367716227ada1d9
home3.jpg caf7842d7429fd6ea99429666e97f0248cde71e1b14336a0d42443857ac0ed91
PINS
