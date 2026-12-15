#!/bin/sh
# Builds the Flutter Release APK (arm64). The repository keeps only lib/, pubspec.yaml and a small Android overlay;
# `flutter create` generates the rest. Flutter builds are heavy: do not run this on a small machine, use
# the "Flutter build" GitHub workflow (workflow_dispatch) or set FLUTTER_BUILD_HOST=user@host.
set -eu
cd "$(dirname "$0")"
APK=build/app/outputs/flutter-apk/app-release.apk
[ -f "$APK" ] && [ -z "${REBUILD:-}" ] && { echo "$APK exists (REBUILD=1 to rebuild)"; exit 0; }
if [ -n "${FLUTTER_BUILD_HOST:-}" ]; then
  rsync -a --delete --exclude build --exclude android --exclude .dart_tool ./ "$FLUTTER_BUILD_HOST:rwa-flutter/streakly-flutter/"
  ssh "$FLUTTER_BUILD_HOST" 'cd rwa-flutter/streakly-flutter && ./build.sh'
  mkdir -p "$(dirname "$APK")"
  scp -q "$FLUTTER_BUILD_HOST:rwa-flutter/streakly-flutter/$APK" "$APK"
  exit 0
fi
[ -d android ] || flutter create --platforms=android --org dev.nativeanything --project-name streakly_flutter --no-overwrite . >/dev/null
cp -R android-overlay/. android/
# debuggable Release: lets the seed hook write app data through `adb shell run-as` (same trick as the Compose port)
mkdir -p "${GRADLE_USER_HOME:-$HOME/.gradle}/init.d"
cat > "${GRADLE_USER_HOME:-$HOME/.gradle}/init.d/rwa-debuggable.gradle" <<'GRADLE'
allprojects {
    afterEvaluate { p ->
        if (p.plugins.hasPlugin("com.android.application")) {
            p.android.buildTypes.release.debuggable = true
        }
    }
}
GRADLE
flutter pub get
rm -rf test   # the generated sample test is for a different app
flutter analyze --no-fatal-infos --no-fatal-warnings
flutter build apk --release --target-platform android-arm64
