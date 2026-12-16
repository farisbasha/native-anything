#!/bin/bash
# (Re)starts Metro for this example in development mode, with the test-build variables set.
# CI=1 turns file watching off, so run this again after every edit.
# It stops only the process that listens on its OWN port (default 8088), never anything else.
# Usage: EXPO_PUBLIC_API_URL=http://127.0.0.1:18092 gate/metro.sh [defect]   (a seeded defect name, see src/rwa-defects.ts)
PORT="${RWA_METRO_PORT:-8088}"
PID="$(ss -ltnp 2>/dev/null | grep ":$PORT " | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | head -1)"
[ -n "$PID" ] && { pkill -P "$PID" 2>/dev/null; kill "$PID" 2>/dev/null; sleep 1; }
cd "$(dirname "$0")/.." || exit 1
export CI=1
export EXPO_PUBLIC_RWA_NOW=2026-03-02T09:00:00.000Z EXPO_PUBLIC_RWA_FRESH=1 EXPO_PUBLIC_RWA_DEFECT="${1:-}"
# The phone reaches the API through `adb reverse tcp:18092 tcp:18092` plus an SSH tunnel to the box.
export EXPO_PUBLIC_API_URL="${EXPO_PUBLIC_API_URL:-http://127.0.0.1:18092}"
nohup npx expo start --port "$PORT" --host localhost --clear > /tmp/metro-conduit.log 2>&1 &
for _ in $(seq 1 90); do grep -q "Waiting on" /tmp/metro-conduit.log && break; sleep 1; done
echo "metro up on $PORT, api $EXPO_PUBLIC_API_URL, defect=${EXPO_PUBLIC_RWA_DEFECT:-none}"
