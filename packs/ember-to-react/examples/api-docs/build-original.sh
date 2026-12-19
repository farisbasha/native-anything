#!/usr/bin/env bash
# Builds the Ember original at its pinned commit. Usage: build-original.sh <out-dir>   (leaves the built app in <out-dir>)
# Runs in the judge job (read-only token, no secrets). Third-party code, pinned by SHA: dependencies from its pnpm lockfile,
# no install scripts.
#
# The application is ember-learn/ember-api-docs, the Ember API documentation viewer (api.emberjs.com): Ember 6.7 with classic
# .hbs templates, Ember Data 4.12 (a JSONAPIAdapter and a JSONAPISerializer of its own), Embroider + webpack, prember.
# Its adapter reads the documentation as JSON files from the page's own origin; the build copies the folder
# `ember-api-docs-data/` (json-docs/ and rev-index/) into the built application (lib/api-docs-data). Upstream that folder is an
# unpinned clone of ember-learn/ember-api-docs-data, which has no licence file; here it is this proof's own data (data/, written
# by data/make.mjs), the same files the port serves. Nothing of the checkout changes.
set -euo pipefail
REPO=https://github.com/ember-learn/ember-api-docs   # MIT, LICENSE at the pin, see ../LICENSE.md
PIN=e750dd04e0eea7641010a38b5ec0977447206228
here="$(cd "$(dirname "$0")" && pwd)"
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"

[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q -f "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"

rm -rf "$src/ember-api-docs-data" && mkdir -p "$src/ember-api-docs-data"
cp -R "$here/data/json-docs" "$here/data/rev-index" "$src/ember-api-docs-data/"

# One line of the checkout changes: prember's list of addresses to prerender becomes empty. Upstream, `ember build` prerenders
# every address of the data with FastBoot, and FastBoot fetches the documents from config.APP.domain, which is
# https://api.emberjs.com in production: the build would read the live site. Without it the build reads nothing from the network
# and the built folder is the client application (index.html for every address), which is what a visitor's browser renders
# after the prerendered HTML is replaced on boot.
sed -i.bak 's#urls: premberUrls(),#urls: [],#' "$src/ember-cli-build.js"
grep -q 'urls: \[\],' "$src/ember-cli-build.js"
rm -f "$src/ember-cli-build.js.bak"

(
  cd "$src"
  corepack enable >/dev/null 2>&1 || npm install -g --silent pnpm@10
  pnpm install --frozen-lockfile --ignore-scripts --reporter=silent
  pnpm exec ember build --environment=production
)
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/dist/." "$out/"
