#!/usr/bin/env bash
# Builds the AngularJS original at its pinned commit. Usage: build-original.sh <out-dir>   (leaves the built app in <out-dir>)
# Runs in the judge job (read-only token, no secrets). Third-party code, pinned by SHA: no install scripts.
# Needs node 22, npm, git, curl and linux-x64 or macOS (node 10 runs as x64, through Rosetta on Apple silicon).
#
# The application's own build is `gulp build` (gulp 3, browserify, babelify, ng-annotate, uglify). gulp 3 does not run on
# node 12 or later, so the dependencies are installed by node 22's npm from the lockfile kept next to this script, and the
# gulp task itself runs on node 10.24.1, fetched from nodejs.org and checked against its published sha256.
# The repository has no lockfile. package-lock.original.json was resolved from its package.json ranges on 17 December 2026,
# then `angular` was set to 1.5.11 (inside the app's own range ^1.5.0-rc.2): with the newest match, 1.8.3, the signed-in
# article page throws "Cannot read properties of undefined (reading 'author')" and draws empty cards, because AngularJS 1.6
# stopped assigning component bindings before the controller constructor runs and two of the app's components (comment,
# article-actions) read them there. 1.5 is the line the app was written for (its addresses are `#/...`, not 1.6's `#!/...`).
#
# Two lines of the checkout are replaced, nothing else:
# - app.constants.js: the API address (the public demo API) points at the offline mock of the pair;
# - index.html: the stylesheet https://demo.productionready.io/main.css answers 404 (checked 17 December 2026; the web archive
#   has it with status 200 up to January 2025). assets/main.css is that file as the web archive kept it (snapshots of April 2022
#   and December 2024 are byte-identical); it is served next to index.html and the link points at it.
set -euo pipefail
REPO=https://github.com/gothinkster/angularjs-realworld-example-app   # MIT, see ../../LICENSE.md
PIN=08755ca543e13cb26bc7086d0596ad58567a6f78
NODE10=v10.24.1
CSS_SHA256=173e454a97320144c76aa911116c5b4fc634fa0b4dd9471d32803da3a795cf45
here="$(cd "$(dirname "$0")" && pwd)"
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
api="${WEB_PROOF_API:-http://127.0.0.1:18095}"
sha256() { if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q -f "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"

case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) plat=linux-x64; node_sha=7a70083a73719a3c7846533923d5c4e955405c2b4ba1c1abd95ed21ae8b52775 ;;
  Darwin-*) plat=darwin-x64; node_sha=8088968a896e17c21b98187f8083291df9c88d0baa100a6cb9553e53c4fb17f8 ;;
  *) echo "build-original.sh: needs linux-x64 or macOS (node $NODE10 has no build for $(uname -s)-$(uname -m))" >&2; exit 1 ;;
esac
tools="$out.tools"
node10="$tools/node-$NODE10-$plat/bin/node"
if [ ! -x "$node10" ]; then
  mkdir -p "$tools"
  curl -sSfL -o "$tools/node.tar.gz" "https://nodejs.org/dist/$NODE10/node-$NODE10-$plat.tar.gz"
  test "$(sha256 "$tools/node.tar.gz")" = "$node_sha"
  tar xzf "$tools/node.tar.gz" -C "$tools"
fi

test "$(sha256 "$here/assets/main.css")" = "$CSS_SHA256"

sed -i.bak "s#https://conduit.productionready.io/api#$api/api#" "$src/src/js/config/app.constants.js"
grep -q "api: '$api/api'" "$src/src/js/config/app.constants.js"
sed -i.bak 's#//demo.productionready.io/main.css#main.css#' "$src/src/index.html"
grep -q 'href="main.css"' "$src/src/index.html"

cp "$here/package-lock.original.json" "$src/package-lock.json"
(cd "$src" && npm ci --silent --ignore-scripts --no-audit --no-fund >/dev/null && "$node10" node_modules/gulp/bin/gulp.js build >/dev/null)
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/dist/." "$out/" && cp "$here/assets/main.css" "$out/main.css"
