#!/bin/bash
# Starts Metro for this example with the in-app tree source on (gate build). Run it on the Linux box; the phone reaches it through
# `adb reverse tcp:$PORT tcp:$PORT` plus an SSH tunnel `ssh -N -L $PORT:localhost:$PORT <box>` when the phone is attached elsewhere.
# Usage: gate/metro.sh [port]   (kills nothing: it prints the PID; stop it with `kill <pid>`)
PORT="${1:-${RWA_METRO_PORT:-8095}}"
cd "$(dirname "$0")/.." || exit 1
export CI=1 EXPO_PUBLIC_RWA_TREE=1 EXPO_PUBLIC_RWA_TREE_ENDPOINT=http://127.0.0.1:8099
nohup npx expo start --port "$PORT" --host localhost --clear > "/tmp/metro-guarita-log-$PORT.log" 2>&1 &
echo $! > "/tmp/metro-guarita-log-$PORT.pid"
for _ in $(seq 1 90); do grep -q "Waiting on" "/tmp/metro-guarita-log-$PORT.log" && break; sleep 1; done
echo "metro up on $PORT, pid $(cat /tmp/metro-guarita-log-$PORT.pid)"
