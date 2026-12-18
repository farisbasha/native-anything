#!/usr/bin/env bash
# Builds the ionic-conference-app original (Ionic Angular 9 + Capacitor 8.7) for the proof: clones the pinned commit,
# applies original.patch (route hook, ionicconf:// intent filter, debug-signed debuggable Release; see
# packs/ionic-to-expo/proof/PREREG.md), installs the dependencies from the original's own lockfile, builds the web app and
# copies it into the Capacitor Android project with the original's own native-build commands (`npm run build`, then
# `npx cap sync`, as its .github/workflows/capacitor-sync.yml does; the production configuration of its web CI adds a
# service worker, which a native build does not use) and leaves $ORIG_OUT/original.apk (no native code of its own: one APK
# for every ABI).
# Toolchain: Node 22 (the original's engines field) and JDK 21 (Capacitor 8). Needs the Android SDK. Run from the repo root.
set -euo pipefail
: "${ORIG_OUT:?set ORIG_OUT}"
SOURCE_REPO="${SOURCE_REPO:-https://github.com/ionic-team/ionic-conference-app}"
SOURCE_SHA="${SOURCE_SHA:-d79ae17f7b3f5c272b3d446e04066cc88a774fc2}"
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
SRC="$WORK/ionic-conference-app"
rm -rf "$SRC"
git clone --quiet "$SOURCE_REPO" "$SRC"
git -C "$SRC" checkout --quiet "$SOURCE_SHA"
git -C "$SRC" apply "$HERE/original.patch"

JDK21="${JAVA_HOME_21_X64:-${JDK21_HOME:-}}"
[ -n "$JDK21" ] || { echo "set JAVA_HOME_21_X64 or JDK21_HOME (Capacitor 8 needs JDK 21)"; exit 1; }
export JAVA_HOME="$JDK21" PATH="$JDK21/bin:$PATH"
node --version && java -version 2>&1 | head -1

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
SDKM="$SDK/cmdline-tools/latest/bin/sdkmanager"
if [ -x "$SDKM" ]; then
  yes | "$SDKM" --licenses > /dev/null || true
  "$SDKM" --install "platforms;android-36" > /dev/null
fi

cd "$SRC"
npm ci --no-audit --no-fund
npm run build
npx cap sync android
cd android
printf 'sdk.dir=%s\n' "$SDK" > local.properties
./gradlew assembleRelease --no-daemon -q
mkdir -p "$ORIG_OUT"
cp app/build/outputs/apk/release/app-release.apk "$ORIG_OUT/original.apk"
echo "original: $ORIG_OUT/original.apk"
