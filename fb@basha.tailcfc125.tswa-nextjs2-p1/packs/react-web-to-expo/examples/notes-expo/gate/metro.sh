#!/bin/bash
# (Re)starts Metro for this example in development mode, with the test-build variables set.
# CI=1 turns file watching off, so run this again after every edit. Usage: gate/metro.sh [defect]
# Run it where the app is installed (for the sample runs: the Linux box). The phone reaches Metro through
# `adb reverse tcp:$PORT tcp:$PORT`, plus an SSH tunnel `ssh -N -L $PORT:localhost:$PORT <box>` when the phone is attached elsewhere.
# Stop whatever listens on this script's own port (default 8087, not Metro's usual 8081, so other projects are left alone).
PORT="${RWA_METRO_PORT:-8087}"
PID="$(ss -ltnp 2>/dev/null | grep ":$PORT " | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | head -1)"
[ -n "$PID" ] && { pkill -P "$PID" 2>/dev/null; kill "$PID" 2>/dev/null; sleep 1; }
cd "$(dirname "$0")/.." || exit 1
export CI=1
PORT="${RWA_METRO_PORT:-8087}"
export EXPO_PUBLIC_RWA_SEED=20260302 EXPO_PUBLIC_RWA_NOW=2026-03-02T09:00:00.000Z EXPO_PUBLIC_RWA_FRESH=1
export EXPO_PUBLIC_RWA_DEFECT="${1:-}"
nohup npx expo start --port "$PORT" --host localhost --clear > /tmp/metro-notes.log 2>&1 &
for _ in $(seq 1 60); do grep -q "Waiting on" /tmp/metro-notes.log && break; sleep 1; done
echo "metro up, defect=${EXPO_PUBLIC_RWA_DEFECT:-none}"
