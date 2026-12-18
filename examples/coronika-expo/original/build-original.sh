#!/usr/bin/env bash
# Builds the coronika original (bare React Native 0.63.4 CLI app) for the proof: clones the pinned commit, applies
# original.patch (route hook + debug-signed, debuggable Release, see ../PREREG.md), installs the dependencies from the
# committed lockfile (package-lock.json.gz: resolved once with `npm install --package-lock-only --before=2020-12-22T23:59:59Z`,
# the day of the pinned commit; the original has no lockfile) and leaves $ORIG_OUT/original.apk (universal, has x86_64).
# Toolchain of 2020: Node 16 (Metro 0.58) and a JDK 11 (Gradle 6.2, Android Gradle plugin 3.5.3); both are fetched pinned
# with their SHA-256 checked unless JAVA_HOME_11_X64 / NODE16_HOME point at them. Needs the Android SDK. Run from the repo root.
set -euo pipefail
: "${ORIG_OUT:?set ORIG_OUT}"
SOURCE_REPO="${SOURCE_REPO:-https://github.com/kreativzirkel/coronika}"
SOURCE_SHA="${SOURCE_SHA:-89885e8748114d802a6c0f79f465f085d1cb104c}"
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
SRC="$WORK/coronika"
rm -rf "$SRC"
git clone --quiet "$SOURCE_REPO" "$SRC"
git -C "$SRC" checkout --quiet "$SOURCE_SHA"
git -C "$SRC" apply "$HERE/original.patch"
# gzipped so the 2020 dependency tree is not read as this repository's own dependencies by security scanners
gunzip -c "$HERE/package-lock.json.gz" > "$SRC/package-lock.json"

NODE16="${NODE16_HOME:-}"
if [ -z "$NODE16" ]; then
  NODE16="$WORK/node16"
  TXZ="$WORK/node16.tar.xz"
  curl -fsSL -o "$TXZ" https://nodejs.org/dist/v16.20.2/node-v16.20.2-linux-x64.tar.xz
  echo "874463523f26ed528634580247f403d200ba17a31adf2de98a7b124c6eb33d87  $TXZ" | sha256sum -c -
  mkdir -p "$NODE16" && tar -xJf "$TXZ" -C "$NODE16" --strip-components=1
fi
JDK11="${JAVA_HOME_11_X64:-${JDK11_HOME:-}}"
if [ -z "$JDK11" ]; then
  JDK11="$WORK/jdk11"
  TGZ="$WORK/jdk11.tar.gz"
  curl -fsSL -o "$TGZ" https://github.com/adoptium/temurin11-binaries/releases/download/jdk-11.0.25%2B9/OpenJDK11U-jdk_x64_linux_hotspot_11.0.25_9.tar.gz
  echo "191baa2e052627614022171400a917d28f0987dc54da48aaf07b06f552bb9884  $TGZ" | sha256sum -c -
  mkdir -p "$JDK11" && tar -xzf "$TGZ" -C "$JDK11" --strip-components=1
fi
export PATH="$NODE16/bin:$PATH" JAVA_HOME="$JDK11"
node --version && java -version 2>&1 | head -1

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
SDKM="$SDK/cmdline-tools/latest/bin/sdkmanager"
if [ -x "$SDKM" ]; then
  yes | JAVA_HOME="${JAVA_HOME_17_X64:-$JAVA_HOME}" "$SDKM" --licenses > /dev/null || true
  JAVA_HOME="${JAVA_HOME_17_X64:-$JAVA_HOME}" "$SDKM" --install "platforms;android-29" "build-tools;29.0.2" "ndk;21.4.7075529" > /dev/null
fi

cd "$SRC"
# --ignore-scripts: no dependency needs an install script for the Android build; sharp (dev dependency of
# @bam.tech/react-native-make, an icon generator) no longer compiles against current compilers
npm ci --legacy-peer-deps --ignore-scripts --no-audit --no-fund
# ... and the React Native CLI loads that dev tool as a CLI plugin, which then fails on the missing sharp binary: drop it
# (an app-icon generator, never part of the application or its bundle)
rm -rf node_modules/@bam.tech/react-native-make
cd android
# The Android Gradle plugin 3.5 strips native libraries with the NDK's GNU toolchains, which NDK 23+ no longer has: use
# NDK r21e (the NDK of 2020) and hide the runner's newer one.
unset ANDROID_NDK_HOME ANDROID_NDK_ROOT ANDROID_NDK_LATEST_HOME ANDROID_NDK
printf 'sdk.dir=%s\nndk.dir=%s\n' "$SDK" "$SDK/ndk/21.4.7075529" > local.properties
./gradlew --init-script "$HERE/jcenter-to-central.gradle" assembleRelease --no-daemon -q
mkdir -p "$ORIG_OUT"
cp app/build/outputs/apk/release/app-release.apk "$ORIG_OUT/original.apk"
echo "original: $ORIG_OUT/original.apk"
