#!/bin/sh
# Builds the Flutter Release APK (arm64). The repository keeps only lib/, pubspec.yaml and a small Android overlay;
# `flutter create` generates the rest. Flutter builds are heavy: do not run this on a small machine, use
# the "Flutter build" GitHub workflow (workflow_dispatch) or set FLUTTER_BUILD_HOST=user@host.
set -eu
cd "$(dirname "$0")"
# RWA_DEFECT=<id> plants one defect of defect-patches.json (the planted-defect proof, scripts/android-defects.sh); empty restores the source.
# A planted defect, and the build that follows it, never reuse an earlier APK.
node ../../scripts/android-defect-patch.mjs defect-patches.json "${RWA_DEFECT:-}"
if [ -n "${RWA_DEFECT:-}" ]; then REBUILD=1; mkdir -p build && touch build/.rwa-defect-built
elif [ -f build/.rwa-defect-built ]; then REBUILD=1; rm -f build/.rwa-defect-built; fi
APK=build/app/outputs/flutter-apk/app-release.apk
[ -f "$APK" ] && [ -z "${REBUILD:-}" ] && { echo "$APK exists (REBUILD=1 to rebuild)"; exit 0; }
if [ -n "${FLUTTER_BUILD_HOST:-}" ]; then
  rsync -a --delete --exclude build --exclude android --exclude .dart_tool ./ "$FLUTTER_BUILD_HOST:rwa-flutter/streakly-flutter/"
  ssh "$FLUTTER_BUILD_HOST" 'cd rwa-flutter/streakly-flutter && ./build.sh'
  mkdir -p "$(dirname "$APK")"
  scp -q "$FLUTTER_BUILD_HOST:rwa-flutter/streakly-flutter/$APK" "$APK"
  exit 0
fi
[ -d android ] || flutter create --platforms=android --org dev.rewriteanything --project-name streakly_flutter --no-overwrite . >/dev/null
cp -R android-overlay/. android/
# (the manifest overlay sets android:debuggable="true": the seed hook writes app data through `adb shell run-as`;
#  a Gradle init script that flips the release build type makes Flutter build in debug mode, so do not use one)
flutter pub get
rm -rf test   # the generated sample test is for a different app
flutter analyze --no-fatal-infos --no-fatal-warnings
flutter build apk --release --target-platform "${FLUTTER_TARGET_PLATFORM:-android-arm64}" || echo "flutter build exit $?"
# the tool names the file after the ABI in some cases: find it and put it where the config expects it
if [ ! -f "$APK" ]; then
  F=$(find build -name '*.apk' -path '*release*' 2>/dev/null | head -1)
  echo "APKs under build/: $(find build -name '*.apk' 2>/dev/null | tr '\n' ' ')"
  if [ -n "$F" ]; then mkdir -p "$(dirname "$APK")" && cp "$F" "$APK"; else flutter build apk --release --target-platform "${FLUTTER_TARGET_PLATFORM:-android-arm64}" -v 2>&1 | tail -60; exit 1; fi
fi
