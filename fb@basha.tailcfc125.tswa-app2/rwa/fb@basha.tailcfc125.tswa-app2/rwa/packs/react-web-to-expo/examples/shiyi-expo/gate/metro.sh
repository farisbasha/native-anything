#!/bin/bash
# (Re)starts Metro for this example in development mode, with the test-build variables set.
# CI=1 turns file watching off, so run this again after every edit. Usage: gate/metro.sh [defect]
pkill -f "expo start" 2>/dev/null
cd "$(dirname "$0")/.." || exit 1
export CI=1
export EXPO_PUBLIC_RWA_SEED=20260302 EXPO_PUBLIC_RWA_NOW=2026-03-02T09:00:00.000Z EXPO_PUBLIC_RWA_FRESH=1
export EXPO_PUBLIC_RWA_DEFECT="${1:-}"
nohup npx expo start --port 8081 --host localhost --clear > /tmp/metro-shiyi.log 2>&1 &
for _ in $(seq 1 30); do grep -q "Waiting on" /tmp/metro-shiyi.log && break; sleep 1; done
echo "metro up, defect=${EXPO_PUBLIC_RWA_DEFECT:-none}"
