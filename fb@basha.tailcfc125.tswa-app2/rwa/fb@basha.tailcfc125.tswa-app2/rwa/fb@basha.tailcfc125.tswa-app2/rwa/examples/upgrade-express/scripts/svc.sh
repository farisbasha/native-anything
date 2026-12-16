#!/bin/bash
# svc.sh install|restart|stop <before|after-naive|after> [port]   (used as OLD/NEW reset hooks by the configs)
set -euo pipefail
HERE=$(cd "$(dirname "$0")/.." && pwd)
cmd=${1:?}; variant=${2:?}; port=${3:-3000}
dir=$HERE/$variant; pidf=$HERE/.pid-$variant
stop() { [ -f "$pidf" ] && kill "$(cat "$pidf")" 2>/dev/null || true; rm -f "$pidf"; }
case $cmd in
  install) (cd "$dir" && npm install --no-audit --no-fund --no-package-lock --silent) ;;
  stop) stop ;;
  restart)
    stop
    cd "$dir"
    PORT=$port nohup node server.js >"$HERE/.log-$variant" 2>&1 </dev/null &
    echo $! >"$pidf"
    for _ in $(seq 1 50); do curl -fs -o /dev/null "http://127.0.0.1:$port/health" && exit 0; sleep 0.2; done
    echo "$variant did not become ready on $port" >&2; exit 1 ;;
esac
