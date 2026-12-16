#!/bin/sh
# Builds the Flutter app for the iOS simulator (Runner.app). The repository keeps only lib/, pubspec.yaml and a small iOS
# overlay (ios-overlay/Runner: AppDelegate.swift and RwaChannels.swift, joined into the generated AppDelegate.swift); `flutter create` generates the rest.
# Needs macOS with Xcode and the Flutter SDK (the "iOS proof" workflow installs the pinned one).
set -eu
cd "$(dirname "$0")"
APP=build/ios/iphonesimulator/Runner.app
[ -d "$APP" ] && [ -z "${REBUILD:-}" ] && { echo "$APP exists (REBUILD=1 to rebuild)"; exit 0; }
[ -d ios ] || flutter create --platforms=ios --org dev.rewriteanything --project-name streakly_flutter --no-overwrite . >/dev/null
# one file: a new .swift file in ios/Runner would not be part of the generated Xcode target
cat ios-overlay/Runner/AppDelegate.swift ios-overlay/Runner/RwaChannels.swift > ios/Runner/AppDelegate.swift
rm -f test/widget_test.dart   # the generated sample test is for a different app
flutter pub get
flutter analyze --no-fatal-infos --no-fatal-warnings
# Flutter builds the simulator app in the mode you ask for; release is AOT for devices only, so the simulator gets debug
flutter build ios --simulator --debug --no-codesign
