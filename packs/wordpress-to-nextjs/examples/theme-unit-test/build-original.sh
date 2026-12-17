#!/usr/bin/env bash
# Builds the WordPress original of this proof. Usage: build-original.sh <out-dir>   (leaves db.sql and wp-content/ in <out-dir>)
# Runs in the judge job (read-only token, no secrets). Every input is pinned in pins.env and checked: the images by digest, the theme
# and the importer by SHA-256, the Theme Unit Test content at commit b47acf980696897936265182cb684dca648476c7 and by SHA-256.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
grep -q '^CONTENT_COMMIT=b47acf980696897936265182cb684dca648476c7$' "$here/pins.env"
exec "$here/site.sh" build "${1:?out dir}"
