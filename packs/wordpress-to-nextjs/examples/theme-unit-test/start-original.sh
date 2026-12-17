#!/usr/bin/env bash
# Starts the built WordPress original in the foreground (web-proof.json `originalServer`). Usage: start-original.sh <built-dir> <port>
# SIGTERM stops and removes its two containers and their network.
set -euo pipefail
exec "$(cd "$(dirname "$0")" && pwd)/site.sh" serve "${1:?built dir}" "${2:?port}"
