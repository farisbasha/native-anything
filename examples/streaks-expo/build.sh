#!/bin/sh
# Builds the Expo port as a Release APK (JS bundle embedded, no dev server). Heavy: use the "Android proof" workflow on a hosted runner,
# or set ANDROID_BUILD_HOST. ABI: x86_64 for the hosted emulator (FLUTTER_TARGET_PLATFORM=android-x64 from the workflow), arm64-v8a otherwise.
set -eu
cd "$(dirname "$0")"
APK=android/app/build/outputs/apk/release/app-release.apk
[ -f "$APK" ] && [ -z "${REBUILD:-}" ] && { echo "$APK exists (REBUILD=1 to rebuild)"; exit 0; }
case "${FLUTTER_TARGET_PLATFORM:-android-arm64}" in android-x64) ABI=x86_64 ;; *) ABI=arm64-v8a ;; esac
npm ci
rm -rf android
# Proof build only: no soft keyboard on focus (see MAPPING.md, "Focused text field").
export EXPO_PUBLIC_RWA_PROOF=1
export EXPO_PUBLIC_RWA_DEFECT="${RWA_DEFECT:-}"
npx expo prebuild -p android --no-install
cd android
./gradlew assembleRelease --no-daemon -PreactNativeArchitectures="$ABI" -q
