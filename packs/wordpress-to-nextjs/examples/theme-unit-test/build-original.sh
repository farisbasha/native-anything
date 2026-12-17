#!/usr/bin/env bash
# SELF-CHECK BRANCH: build b4 of the original (pinned at CONTENT_COMMIT b47acf980696897936265182cb684dca648476c7), list its addresses,
# ask each twice with rwa prove api, leave the build in <out-dir> for the capture.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
RWA="${RWA:-$PWD/dist/src/cli.js}" exec "$here/selfcheck.sh" "${1:?out dir}" b4
