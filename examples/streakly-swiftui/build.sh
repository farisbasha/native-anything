#!/bin/sh
# Inner-loop build: compile the SwiftUI sources straight into a simulator .app (no Xcode project, seconds).
# The target follows the host architecture (arm64 on Apple silicon, x86_64 on Intel runners).
# For a real app, generate a project with XcodeGen from project.yml instead.
set -e
cd "$(dirname "$0")"
# RWA_DEFECT=<id> plants one defect of defect-patches.json (the planted-defect proof, scripts/ios-defects.sh); empty restores the source
node ../../scripts/android-defect-patch.mjs defect-patches.json "${RWA_DEFECT:-}"
OUT=build/StreaklyNative.app
rm -rf "$OUT" && mkdir -p "$OUT"
xcrun -sdk iphonesimulator swiftc -target "$(uname -m)-apple-ios26.0-simulator" -parse-as-library -Onone \
  -module-name StreaklyNative Sources/*.swift -o "$OUT/StreaklyNative"
cp Info.plist "$OUT/Info.plist"
codesign -s - --force "$OUT" >/dev/null 2>&1 || true
