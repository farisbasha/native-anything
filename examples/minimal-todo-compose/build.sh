#!/bin/sh
# Builds the Compose Release APK (debug-signed, debuggable so the seed can write the same files into both apps).
# RWA_DEFECT=<id> builds one planted defect (see PREREG.md); the faithful build has none.
set -eu
cd "$(dirname "$0")"
./gradlew assembleRelease -q -PrwaDefect="${RWA_DEFECT:-}"
