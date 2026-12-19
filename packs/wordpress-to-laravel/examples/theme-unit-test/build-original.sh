#!/usr/bin/env bash
# Builds the WordPress original of this proof: the one of packs/wordpress-to-nextjs, unchanged (its site.sh and pins.env).
# Usage: build-original.sh <out-dir>   (leaves db.sql and wp-content/ in <out-dir>). Content pinned at
# b47acf980696897936265182cb684dca648476c7 (checked by that pack's build-original.sh).
set -euo pipefail
nx="$(cd "$(dirname "$0")/../../../wordpress-to-nextjs/examples/theme-unit-test" && pwd)"
exec "$nx/build-original.sh" "${1:?out dir}"
