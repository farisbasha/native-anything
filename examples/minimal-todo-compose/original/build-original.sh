#!/usr/bin/env bash
# Builds the Minimal-Todo original (Android Views, Java) for the proof: clones the pinned commit, applies
# original.patch (route hook + debug-signed, debuggable Release, see ../MAPPING.md) and leaves $ORIG_OUT/original.apk.
# Needs a JDK 8 (Gradle 4.6 and the Android Gradle plugin 3.2.1 do not run on newer JDKs) and the Android SDK.
# Hosted runners have both: JAVA_HOME_8_X64 and ANDROID_HOME. Run from the repository root.
set -euo pipefail
: "${ORIG_OUT:?set ORIG_OUT}"
SOURCE_REPO="${SOURCE_REPO:-https://github.com/avjinder/Minimal-Todo}"
SOURCE_SHA="${SOURCE_SHA:-83bf4c6f56b808149481b0c4b5a88e8a2215e16b}"
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="${RUNNER_TEMP:-/tmp}/minimal-todo"
rm -rf "$SRC"
git clone --quiet "$SOURCE_REPO" "$SRC"
git -C "$SRC" checkout --quiet "$SOURCE_SHA"
git -C "$SRC" apply "$HERE/original.patch"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
SDKM="$SDK/cmdline-tools/latest/bin/sdkmanager"
if [ -x "$SDKM" ]; then
  yes | "$SDKM" --licenses > /dev/null || true
  "$SDKM" --install "platforms;android-23" "build-tools;28.0.3" > /dev/null
fi
JDK8="${JAVA_HOME_8_X64:-${JDK8_HOME:-}}"
[ -n "$JDK8" ] || { echo "set JAVA_HOME_8_X64 (or JDK8_HOME) to a JDK 8"; exit 1; }
cd "$SRC"
echo "sdk.dir=$SDK" > local.properties
JAVA_HOME="$JDK8" ./gradlew assembleRelease --no-daemon -q
mkdir -p "$ORIG_OUT"
cp app/build/outputs/apk/release/app-release.apk "$ORIG_OUT/original.apk"
echo "original: $ORIG_OUT/original.apk"
