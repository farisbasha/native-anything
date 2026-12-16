#!/bin/sh
# Builds the Compose Release APK. Gradle builds are heavy: set ANDROID_BUILD_HOST=user@host to
# build on a Linux box (JDK 17 + Android SDK, `. ~/rwa-android/env.sh`) and copy the APK back.
set -eu
cd "$(dirname "$0")"
APK=app/build/outputs/apk/release/app-release.apk
if [ -n "${ANDROID_BUILD_HOST:-}" ]; then
  rsync -a --delete --exclude .gradle --exclude build ./ "$ANDROID_BUILD_HOST:rwa-android/native/"
  ssh "$ANDROID_BUILD_HOST" '. ~/rwa-android/env.sh && cd ~/rwa-android/native && ./gradlew assembleRelease --no-daemon -q'
  mkdir -p "$(dirname "$APK")"
  scp -q "$ANDROID_BUILD_HOST:rwa-android/native/$APK" "$APK"
else
  ./gradlew assembleRelease -q
fi
