#!/bin/sh
# Inner-loop build: compile the SwiftUI sources straight into a simulator .app (no Xcode project).
# DRIFTNOTE_DIR points at the pinned Driftnote checkout (only to copy Feather.ttf, MIT, from @expo/vector-icons).
# IOS_TARGET defaults to the runtime of the simulator in use (set NATIVEANY_IOS_TARGET, e.g. 18.3).
set -e
cd "$(dirname "$0")"
OUT=build/DriftnoteNative.app
TARGET=${NATIVEANY_IOS_TARGET:-18.0}
rm -rf "$OUT" && mkdir -p "$OUT"
xcrun -sdk iphonesimulator swiftc -target arm64-apple-ios$TARGET-simulator -parse-as-library -Onone \
  -module-name DriftnoteNative Sources/*.swift -o "$OUT/DriftnoteNative"
cp Info.plist "$OUT/Info.plist"
FONT="${DRIFTNOTE_DIR:-}/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Feather.ttf"
[ -f "$FONT" ] || FONT=assets/Feather.ttf
cp "$FONT" "$OUT/Feather.ttf"
codesign -s - --force "$OUT" >/dev/null 2>&1 || true
