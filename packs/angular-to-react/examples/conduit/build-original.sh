#!/usr/bin/env bash
# Builds the Angular original at its pinned commit. Usage: build-original.sh <out-dir>   (leaves the built app in <out-dir>)
# Runs in the judge job (read-only token, no secrets). Third-party code, pinned by SHA: no install scripts.
# Needs node 22, npm and git. The API address is baked in at build time: the mock API of the pair listens on it.
# The app wants bun (its lockfile is bun.lock); bun is fetched from npm and used only to install the locked dependencies.
set -euo pipefail
REPO=https://github.com/gothinkster/angular-realworld-example-app   # MIT, see ../../LICENSE.md
PIN=a7a19c511b0b25aab1d929a4c0fe6ba55aaeff5c
BUN=1.4.5
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
api="${WEB_PROOF_API:-http://127.0.0.1:18095}"
[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"
# the styles and the logo come from the realworld submodule, pinned by the app's own commit
git -C "$src" submodule update --init -q realworld
# the one line that prefixes every request with the public demo API points at the local mock instead
sed -i.bak "s#https://api.realworld.show/api#$api/api#" "$src/src/app/core/interceptors/api.interceptor.ts"
grep -q "$api/api" "$src/src/app/core/interceptors/api.interceptor.ts"
npm install --silent --no-audit --no-fund --prefix "$out.bun" "bun@$BUN" >/dev/null
(cd "$src" && "$out.bun/node_modules/.bin/bun" install --frozen-lockfile --ignore-scripts >/dev/null && npx --no-install ng build >/dev/null)
rm -rf "$out" && mkdir -p "$out" && cp -R "$src/dist/angular-conduit/browser/." "$out/"
