#!/usr/bin/env bash
# Starts the built WordPress original in the foreground (web-proof.json `originalServer`). Usage: start-original.sh <built-dir> <port>
set -euo pipefail
nx="$(cd "$(dirname "$0")/../../../wordpress-to-nextjs/examples/theme-unit-test" && pwd)"
exec "$nx/start-original.sh" "${1:?built dir}" "${2:?port}"
