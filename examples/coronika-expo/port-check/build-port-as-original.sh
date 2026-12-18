#!/usr/bin/env bash
# Launch check of the port (harness/contrib/pack-app.md, contrib.pack-app.05): android-proof.yml builds "the original" with this
# command, which builds the Expo port instead, so the run captures only the port, on both sides. Leaves $ORIG_OUT/original.apk.
set -euo pipefail
: "${ORIG_OUT:?set ORIG_OUT}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
FLUTTER_TARGET_PLATFORM=android-x64 REBUILD=1 "$HERE/build.sh"
mkdir -p "$ORIG_OUT"
cp "$HERE/android/app/build/outputs/apk/release/app-release.apk" "$ORIG_OUT/original.apk"
