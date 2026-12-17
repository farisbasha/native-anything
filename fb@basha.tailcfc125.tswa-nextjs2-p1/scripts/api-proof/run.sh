#!/bin/bash
# Reproduce one API proof from scratch with Docker. Runs the same on a GitHub-hosted ubuntu runner and on a laptop.
# usage: scripts/api-proof/run.sh <proof-dir> <out-dir> [extra `rwa prove api` args...]
# env:   SKIP_BUILD_NEW=1  the port image is already loaded (CI builds it in a separate, unprivileged job)
#        RWA="node dist/src/cli.js"
# Never point this at anything but throw-away containers: it sends writes and deletes.
set -uo pipefail
PAIR_DIR=$(cd "${1:?proof dir}" && pwd)
OUT=$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)
shift 2
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
RWA=${RWA:-node $ROOT/dist/src/cli.js}
export PAIR_DIR RIG_DIR=${RIG_DIR:-$PAIR_DIR/work}
CONFIG=$(node -e 'const p=JSON.parse(require("fs").readFileSync(process.argv[1]+"/proof.json","utf8"));console.log(p.config)' "$PAIR_DIR")
RIG="$PAIR_DIR/rig/rig.sh"
cleanup() { "$RIG" down >/dev/null 2>&1 || true; }
trap cleanup EXIT
set -e
"$RIG" fetch
"$RIG" build-old
[ "${SKIP_BUILD_NEW:-}" = 1 ] || "$RIG" build-new
"$RIG" up
set +e
$RWA prove api --config "$PAIR_DIR/$CONFIG" --out "$OUT" "$@" 2>&1 | tee "$OUT/run.log"
code=${PIPESTATUS[0]}
echo "rwa prove api exit code: $code (0 everything matches, 2 differences, 1 could not run)"
echo "$code" > "$OUT/exit-code"
# the logs of both sides go with the report: a crash of the port shows up there
"$RIG" logs "$OUT" || true
[ "$code" = 1 ] && exit 1
exit 0
