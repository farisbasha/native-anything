#!/bin/sh
# Builds the Compose Release APK. Gradle builds are heavy: set ANDROID_BUILD_HOST=user@host to
# build on a Linux box (JDK 17 + Android SDK in ~/rwa-android/env.sh) and copy the APK back.
set -eu
cd "$(dirname "$0")"
# RWA_DEFECT=<id> plants one defect of defect-patches.json (the planted-defect proof, scripts/android-defects.sh); empty restores the source
node ../../scripts/android-defect-patch.mjs defect-patches.json "${RWA_DEFECT:-}"
APK=app/build/outputs/apk/release/app-release.apk
if [ -n "${ANDROID_BUILD_HOST:-}" ]; then
  rsync -a --delete --exclude .gradle --exclude build ./ "$ANDROID_BUILD_HOST:rwa-android/streakly-compose/"
  ssh "$ANDROID_BUILD_HOST" '. ~/rwa-android/env.sh && cd ~/rwa-android/streakly-compose && ./gradlew assembleRelease --no-daemon --max-workers=2 -q'
  mkdir -p "$(dirname "$APK")"
  scp -q "$ANDROID_BUILD_HOST:rwa-android/streakly-compose/$APK" "$APK"
else
  ./gradlew assembleRelease -q
fi
