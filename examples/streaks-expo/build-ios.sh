#!/bin/sh
# Builds the Expo port for the iOS simulator as a Release app (JS bundle embedded, no dev server):
# ios/build/Build/Products/Release-iphonesimulator/streaksexpo.app. Needs macOS with Xcode and CocoaPods (the "iOS proof" workflow).
# RWA_DEFECT=<id> builds a planted defect (defects.json); only the proof workflow sets it.
set -eu
cd "$(dirname "$0")"
APP=ios/build/Build/Products/Release-iphonesimulator/streaksexpo.app
[ -d "$APP" ] && [ -z "${REBUILD:-}" ] && { echo "$APP exists (REBUILD=1 to rebuild)"; exit 0; }
[ -d node_modules ] || npm ci
export EXPO_PUBLIC_RWA_PROOF=1
export EXPO_PUBLIC_RWA_DEFECT="${RWA_DEFECT:-}"
if [ ! -d ios ]; then
  echo "$(date +%T) prebuild"
  npx expo prebuild -p ios --no-install
  echo "$(date +%T) pod install"
  (cd ios && pod install)
fi
# Metro caches transformed modules by file content, not by EXPO_PUBLIC_ values: a defect build must not reuse the faithful bundle,
# so a rebuild clears Metro's cache folders (scripts/ios-defects.sh also checks that the bundle changed).
# Only on a CI runner (its own machine): on a shared Mac the folders belong to other projects too.
if [ -n "${REBUILD:-}" ] && [ -n "${CI:-}" ]; then rm -rf "${TMPDIR:-/tmp}"/metro-* "${TMPDIR:-/tmp}"/haste-map-*; fi
rm -rf "$APP"   # a failed build must not leave the previous app behind
echo "$(date +%T) xcodebuild"
WS=$(ls -d ios/*.xcworkspace | head -1); SCHEME=$(basename "$WS" .xcworkspace)
echo "workspace $WS, scheme $SCHEME"
xcodebuild -workspace "$WS" -scheme "$SCHEME" -configuration Release -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath ios/build ARCHS="$(uname -m)" ONLY_ACTIVE_ARCH=YES CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO build > ios/xcodebuild.log 2>&1 || { tail -60 ios/xcodebuild.log; exit 1; }
grep -E '^\*\*|PhaseScriptExecution' ios/xcodebuild.log || true
echo "$(date +%T) xcodebuild done"
ls -d ios/build/Build/Products/Release-iphonesimulator/*.app
ls -d "$APP"
