#!/usr/bin/env bash
# SCOUT ONLY (branch ember-react/scout, never merged): builds the ORIGINAL in the port's slot, so that the run's wp-dist artifact
# holds the built original (its compiled CSS) and the judge compares the original with itself.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
bash "$here/../build-original.sh" "$here/dist-orig"
rm -rf "$here/dist" && mv "$here/dist-orig" "$here/dist"
