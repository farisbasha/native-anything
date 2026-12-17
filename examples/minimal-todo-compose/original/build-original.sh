#!/usr/bin/env bash
# Builds the Minimal-Todo original (Android Views, Java) for the proof: clones the pinned commit, applies
# original.patch (route hook + debug-signed, debuggable Release, see ../MAPPING.md) and leaves $ORIG_OUT/original.apk.
# Needs a JDK 8 (Gradle 4.6 and the Android Gradle plugin 3.2.1 do not run on newer JDKs) and the Android SDK.
# Set JAVA_HOME_8_X64 or JDK8_HOME, or the script fetches a pinned Temurin 8 (hosted runners have no JDK 8). Run from the repository root.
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
# TextDrawable 1.0.1 (MIT) is no longer on any Maven repository: build it from its pinned source instead.
TD="${RUNNER_TEMP:-/tmp}/textdrawable"
rm -rf "$TD"
git clone --quiet https://github.com/amulyakhare/TextDrawable "$TD"
git -C "$TD" checkout --quiet 558677ea31
cp -R "$TD/library/src/main/java/com" "$SRC/app/src/main/java/"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
SDKM="$SDK/cmdline-tools/latest/bin/sdkmanager"
if [ -x "$SDKM" ]; then
  yes | "$SDKM" --licenses > /dev/null || true
  "$SDKM" --install "platforms;android-23" "build-tools;28.0.3" > /dev/null
fi
JDK8="${JAVA_HOME_8_X64:-${JDK8_HOME:-}}"
if [ -z "$JDK8" ]; then
  # Hosted Ubuntu 24.04 images ship no JDK 8: fetch the pinned Temurin build and check its SHA-256.
  JDK8="${RUNNER_TEMP:-/tmp}/jdk8"
  TGZ="${RUNNER_TEMP:-/tmp}/jdk8.tar.gz"
  curl -fsSL -o "$TGZ" https://github.com/adoptium/temurin8-binaries/releases/download/jdk8u432-b06/OpenJDK8U-jdk_x64_linux_hotspot_8u432b06.tar.gz
  echo "abaaa90deadf51bd28921453baf2992b3dff6171bb7142f5bdd14ef269f7b245  $TGZ" | sha256sum -c -
  mkdir -p "$JDK8" && tar -xzf "$TGZ" -C "$JDK8" --strip-components=1
fi
cd "$SRC"
echo "sdk.dir=$SDK" > local.properties
JAVA_HOME="$JDK8" ./gradlew assembleRelease --no-daemon -q
mkdir -p "$ORIG_OUT"
cp app/build/outputs/apk/release/app-release.apk "$ORIG_OUT/original.apk"
echo "original: $ORIG_OUT/original.apk"
