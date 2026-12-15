#!/bin/sh
# Builds the Compose Release APK. Gradle builds are heavy: set ANDROID_BUILD_HOST=user@host to
# build on a Linux box (JDK 17 + Android SDK in ~/rwa-android/env.sh) and copy the APK back.
set -eu
cd "$(dirname "$0")"
# Feather.ttf (MIT, Cole Bemis, as shipped by @expo/vector-icons) is copied into res/font; assets/Feather.ttf is the fallback.
FONT="${DRIFTNOTE_DIR:-}/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Feather.ttf"
[ -f "$FONT" ] || FONT=assets/Feather.ttf
mkdir -p app/src/main/res/font && cp "$FONT" app/src/main/res/font/feather.ttf
APK=app/build/outputs/apk/release/app-release.apk
if [ -n "${ANDROID_BUILD_HOST:-}" ]; then
  rsync -a --delete --exclude .gradle --exclude build ./ "$ANDROID_BUILD_HOST:rwa-android/driftnote-compose/"
  ssh "$ANDROID_BUILD_HOST" '. ~/rwa-android/env.sh && cd ~/rwa-android/driftnote-compose && ./gradlew assembleRelease --no-daemon --max-workers=1 -q'
  mkdir -p "$(dirname "$APK")"
  scp -q "$ANDROID_BUILD_HOST:rwa-android/driftnote-compose/$APK" "$APK"
else
  ./gradlew assembleRelease -q
fi
