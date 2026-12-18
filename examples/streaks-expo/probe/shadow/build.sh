#!/usr/bin/env bash
# Builds the shadow probe for the iOS simulator twice, to <out>/stock/Runner.app (the template as flutter create makes it) and
# <out>/hook/Runner.app (with the Streaks original's SceneDelegate, explicit engine, no storyboard), so the probe also shows whether
# that route hook changes how the original renders. Usage: build.sh <out>. Needs Flutter 3.50.3 and Xcode.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:?out}"; mkdir -p "$OUT"; OUT="$(cd "$OUT" && pwd)"
for variant in stock hook; do
  W="$OUT/src-$variant"; rm -rf "$W"; mkdir -p "$W"; cp -R "$HERE/lib" "$HERE/pubspec.yaml" "$W/"
  cd "$W"
  flutter create --platforms=ios --org dev.rewriteanything --project-name shadow_probe --no-overwrite . >/dev/null
  rm -rf test
  if [ "$variant" = hook ]; then
    cp "$HERE/../../original/SceneDelegate.swift" ios/Runner/SceneDelegate.swift
    P=ios/Runner/Info.plist
    /usr/libexec/PlistBuddy -c "Delete :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication:0:UISceneStoryboardFile" "$P"
    /usr/libexec/PlistBuddy -c "Delete :UIMainStoryboardFile" "$P"
    /usr/libexec/PlistBuddy -c "Add :FlutterDeepLinkingEnabled bool false" "$P"
  fi
  flutter pub get >/dev/null
  flutter build ios --simulator --debug --no-codesign
  mkdir -p "$OUT/$variant"; rm -rf "$OUT/$variant/Runner.app"; cp -R build/ios/iphonesimulator/Runner.app "$OUT/$variant/"
  cd "$HERE"
done
