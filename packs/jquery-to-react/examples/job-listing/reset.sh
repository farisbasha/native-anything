#!/usr/bin/env bash
# Puts the mock API back to its fixtures before every capture run (docs/web-proofs.md, `reset`). Usage: reset.sh original|port
set -euo pipefail
curl -sf -X POST "http://127.0.0.1:${MOCK_PORT:-3000}/__reset" >/dev/null
