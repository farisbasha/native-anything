#!/usr/bin/env bash
# SELF-CHECK BRANCH: the "port" is a second, independent build of the original (b5). RWA_FRESH has no meaning here (nothing to install).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
exec "$here/selfcheck.sh" "${2:?out dir}" b5
