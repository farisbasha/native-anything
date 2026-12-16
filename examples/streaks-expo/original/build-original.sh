#!/usr/bin/env bash
# Builds the pinned Flutter original (Streaks habit tracker, MIT) as an x86_64 Release APK for the hosted emulator.
# Usage: build-original.sh <out-dir>   (clones into <out-dir>/src, writes <out-dir>/original.apk)
# Env: SOURCE_REPO, SOURCE_SHA (defaults below), FLUTTER_TARGET_PLATFORM (android-x64).
# The original is patched in a scratch copy only (listed in ../MAPPING.md): route hook, accessibility tree always on, a build-compatibility import (Flutter 3.50 no longer re-exports Cupertino from material.dart) in original.patch,
# deep-link intent filter, MainActivity.getInitialRoute reading the intent URI. Nothing else changes.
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
rm -rf test
flutter create --platforms=android --org dev.rewriteanything --project-name streaks_habits --no-overwrite . >/dev/null
M=android/app/src/main/AndroidManifest.xml
python3 - "$M" "$SCHEME" <<'PY'
import sys
p, scheme = sys.argv[1], sys.argv[2]
s = open(p).read()
f = f'''
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="{scheme}" />
            </intent-filter>
'''
assert '</activity>' in s
s = s.replace('</activity>', f + '        </activity>', 1)
open(p, 'w').write(s)
PY
K=$(find android/app/src/main/kotlin -name MainActivity.kt)
cat > "$K" <<KT
package dev.rewriteanything.streaks_habits

import io.flutter.embedding.android.FlutterActivity

class MainActivity : FlutterActivity() {
    // The deep link (scheme://route) is the Flutter initial route; the engine's own validity check is skipped on purpose.
    override fun getInitialRoute(): String? = intent?.data?.toString() ?: super.getInitialRoute()
}
KT
flutter pub get
flutter analyze --no-fatal-infos --no-fatal-warnings || true
flutter build apk --release --target-platform "${FLUTTER_TARGET_PLATFORM:-android-x64}"
cp build/app/outputs/flutter-apk/app-release.apk "$OUT/original.apk"
ls -l "$OUT/original.apk"
