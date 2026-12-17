#!/usr/bin/env bash
# Builds the jQuery original at its pinned commit. Usage: build-original.sh <out-dir>   (leaves the site in <out-dir>)
# Runs in the judge job (read-only token, no secrets). Third-party code, pinned by SHA. No build step: the files of
# EmpAdmin_jQueryAjax/ are served as they are. The application calls http://localhost:5000/employee (json-server); the proof's mock
# answers on that address. The logo (img/icon-hcm.png) is replaced in the served folder by a neutral picture of the same size and
# format (placeholders/, pinned), never in the checkout. Needs git and python3.
set -euo pipefail
REPO=https://github.com/asrinivas61/EmpAdmin_JqueryAjax   # MIT, see ../LICENSE.md
PIN=7c35f41d4bfc99274030a780ccf0dad2e982bc0b
here="$(cd "$(dirname "$0")" && pwd)"
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q -f "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"
test -z "$(git -C "$src" status --porcelain)"
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/EmpAdmin_jQueryAjax/." "$out/"
"$here/placeholders/apply.sh" "$out/img"
