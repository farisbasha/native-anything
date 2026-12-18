#!/usr/bin/env bash
# Puts the mock API back to its fixtures before every capture run (docs/web-proofs.md, `reset`). Usage: reset.sh original|port
set -euo pipefail
api="${WEB_PROOF_API:-http://127.0.0.1:18095}"
curl -sf -X POST "$api/__reset" >/dev/null
