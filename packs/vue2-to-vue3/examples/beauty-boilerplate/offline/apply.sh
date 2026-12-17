#!/usr/bin/env bash
# Makes a built app load its two Google Fonts stylesheets from local copies, so a capture never reads the network.
# Usage: offline/apply.sh <built-dir>. Both build scripts call it on their output, so both sides change the same way.
# The two <link> addresses of the original's public/index.html are replaced, nothing else; see offline/README.md.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dir="${1:?built dir}"
index="$dir/index.html"
grep -q '//fonts.googleapis.com/css?family=Roboto:300,400,500,700,400italic' "$index"
grep -q '//fonts.googleapis.com/icon?family=Material+Icons' "$index"
mkdir -p "$dir/offline-fonts"
cp "$here/roboto.css" "$here/material-icons.css" "$here/material-icons-v145.woff2" "$dir/offline-fonts/"
node -e '
const fs = require("fs"); const f = process.argv[1]; let s = fs.readFileSync(f, "utf8");
s = s.replace("//fonts.googleapis.com/css?family=Roboto:300,400,500,700,400italic", "/offline-fonts/roboto.css")
     .replace("//fonts.googleapis.com/icon?family=Material+Icons", "/offline-fonts/material-icons.css");
fs.writeFileSync(f, s);' "$index"
! grep -q 'fonts.googleapis.com' "$index"
