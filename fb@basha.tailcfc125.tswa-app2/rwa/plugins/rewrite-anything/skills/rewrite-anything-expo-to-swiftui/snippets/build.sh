#!/bin/sh
# Inner-loop build for the parity loop: SwiftUI sources -> simulator .app in seconds, no Xcode project.
# Usage: set APP (module/executable name) and keep Sources/*.swift + Info.plist next to this file.
# For the shipping app, generate an Xcode project (e.g. XcodeGen project.yml) from the same sources.
set -e
cd "$(dirname "$0")"
APP=${APP:-MyAppNative}
OUT=build/$APP.app
rm -rf "$OUT" && mkdir -p "$OUT"
xcrun -sdk iphonesimulator swiftc -target arm64-apple-ios26.0-simulator -parse-as-library -Onone \
  -module-name "$APP" Sources/*.swift -o "$OUT/$APP"
cp Info.plist "$OUT/Info.plist"
codesign -s - --force "$OUT" >/dev/null 2>&1 || true
