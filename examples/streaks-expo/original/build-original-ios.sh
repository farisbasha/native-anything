#!/usr/bin/env bash
# Builds the pinned Flutter original (Streaks habit tracker, MIT) for the iOS simulator: <out-dir>/Runner.app.
# Usage: build-original-ios.sh <out-dir>   (clones into <out-dir>/src)   Needs macOS, Xcode and the pinned Flutter SDK on PATH.
# Env: SOURCE_REPO, SOURCE_SHA (defaults below), ORIGINAL_SCHEME (streaksorig).
# The original is patched in a scratch copy only, the same Dart patch as on Android (original.patch: route hook, accessibility tree
# always on, the Cupertino import). iOS-only changes, all outside lib/: the URL scheme, a SceneDelegate that starts the engine with the
# launch URL as its initial route (SceneDelegate.swift), no storyboard window, FlutterDeepLinkingEnabled off. Nothing else changes.
# Flutter builds a simulator app in debug mode only (release is AOT for devices); the original sets debugShowCheckedModeBanner: false.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:?out dir}"; mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"
REPO="${SOURCE_REPO:-https://github.com/lenivalestevao/flutter-habit-tracker}"
SHA="${SOURCE_SHA:-1a7bcfa0fa31cff26c418ca500bbabf6fb692652}"
SCHEME="${ORIGINAL_SCHEME:-streaksorig}"
SRC="$OUT/src"
rm -rf "$SRC"; git clone --quiet "$REPO" "$SRC"; git -C "$SRC" checkout --quiet "$SHA"
cd "$SRC"
git apply "$HERE/original.patch"
# capture mode (iOS proof build only): a steady caret, see ios-capture.patch and ../PREREG-IOS.md
git apply "$HERE/ios-capture.patch"
rm -rf test
flutter create --platforms=ios --org dev.rewriteanything --project-name streaks_habits --no-overwrite . >/dev/null
cp "$HERE/SceneDelegate.swift" ios/Runner/SceneDelegate.swift
P=ios/Runner/Info.plist
PB=/usr/libexec/PlistBuddy
# the window comes from SceneDelegate, not from Main.storyboard (a storyboard would start a second, implicit engine on "/")
$PB -c "Delete :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication:0:UISceneStoryboardFile" "$P"
$PB -c "Delete :UIMainStoryboardFile" "$P"
$PB -c "Add :FlutterDeepLinkingEnabled bool false" "$P"
$PB -c "Add :CFBundleURLTypes array" \
    -c "Add :CFBundleURLTypes:0 dict" \
    -c "Add :CFBundleURLTypes:0:CFBundleURLName string dev.rewriteanything.streaks" \
    -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" \
    -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string $SCHEME" "$P"
echo "bundle id: $(grep -m1 'PRODUCT_BUNDLE_IDENTIFIER = ' ios/Runner.xcodeproj/project.pbxproj | sed 's/.*= //; s/;//')"
flutter pub get
flutter analyze --no-fatal-infos --no-fatal-warnings || true
flutter build ios --simulator --debug --no-codesign --dart-define=RWA_PROOF=true
rm -rf "$OUT/Runner.app"
cp -R build/ios/iphonesimulator/Runner.app "$OUT/Runner.app"
/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$OUT/Runner.app/Info.plist"
