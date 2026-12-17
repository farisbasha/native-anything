#!/usr/bin/env bash
# Builds the Vue 2 original at its pinned commit. Usage: build-original.sh <out-dir>   (leaves the built app in <out-dir>)
# Runs in the judge job (read-only token, no secrets). Third-party code, pinned by SHA: no install scripts.
# The original is Vue CLI 4 (webpack 4) with node-sass 4.14.1, which needs node 14 and a native binding. Both are fetched
# from their release pages and checked by sha256: node 14 runs only the build, the binding is handed to node-sass through
# SASS_BINARY_PATH (what its install script would have downloaded). Dependencies come from the original's own lockfile.
# One line of the checkout changes: the API address in src/.env.js (WEB_PROOF_API, where the mock API listens).
set -euo pipefail
REPO=https://github.com/zmts/beauty-vuejs-boilerplate        # MIT, LICENSE at the pin
PIN=a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49
here="$(cd "$(dirname "$0")" && pwd)"
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
tools="$out.tools"
export WEB_PROOF_API="${WEB_PROOF_API:-http://127.0.0.1:18095}"
[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q -f "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"

case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) plat=linux-x64; ext=tar.xz
    node_sha=05c08a107c50572ab39ce9e8663a2a2d696b5d262d5bd6f98d84b997ce932d9a
    bind_sha=2817e70b527d5621b18bb890c9bb6ef8b49880f76a72e0c73e03c7f1e6c8e3b2 ;;
  Darwin-*) plat=darwin-x64; ext=tar.gz   # x64 under Rosetta on Apple silicon: node-sass 4.14.1 has no arm64 binding
    node_sha=a024f0dd5a4c1f951b79959c3e991b30a5919a734ab3e197ae0ef439e5a538b5
    bind_sha=bc4bba3ec79b9e0d21e3d61882095c29e8fae3f123ae3f8e489aed7bdfc78416 ;;
  *) echo "build-original.sh: no node 14 / node-sass binding pinned for $(uname -s)-$(uname -m)" >&2; exit 1 ;;
esac
sha() { if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d' ' -f1; }
fetch() { # url file sha
  [ -f "$2" ] && [ "$(sha "$2")" = "$3" ] && return 0
  curl -fsSL "$1" -o "$2.part" && mv "$2.part" "$2"
  [ "$(sha "$2")" = "$3" ] || { echo "sha256 mismatch: $1" >&2; exit 1; }
}
mkdir -p "$tools"
fetch "https://nodejs.org/dist/v14.21.3/node-v14.21.3-$plat.$ext" "$tools/node14.$ext" "$node_sha"
fetch "https://github.com/sass/node-sass/releases/download/v4.14.1/$plat-83_binding.node" "$tools/$plat-83_binding.node" "$bind_sha"
[ -x "$tools/node14/bin/node" ] || { mkdir -p "$tools/node14" && tar -xf "$tools/node14.$ext" -C "$tools/node14" --strip-components 1; }

# the one source change: the API address
grep -q "^export const API_URL = \`http://localhost:\${API_PORT}\`$" "$src/src/.env.js"
node -e 'const fs=require("fs"),f=process.argv[1];fs.writeFileSync(f,fs.readFileSync(f,"utf8").replace(/^export const API_URL = .*$/m,"export const API_URL = "+JSON.stringify(process.argv[2])))' "$src/src/.env.js" "$WEB_PROOF_API"

(cd "$src" && npm ci --ignore-scripts --no-audit --no-fund --loglevel=error >/dev/null)
(cd "$src" && SASS_BINARY_PATH="$tools/$plat-83_binding.node" NODE_ENV=production \
  "$tools/node14/bin/node" node_modules/@vue/cli-service/bin/vue-cli-service.js build >/dev/null)
git -C "$src" checkout -q -- src/.env.js
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/dist/." "$out/"
"$here/offline/apply.sh" "$out"
