#!/usr/bin/env bash
# Builds the Next.js port of Actual's web client. Usage: build-port.sh <port-dir> <out-dir>
# Runs in the unprivileged job (no token, no secrets). The script comes from the judge checkout; <port-dir> is the port's overlay:
#   files/    added to packages/desktop-client of the pinned original (the App Router app/, next.config.mjs, next/)
#   patches/  applied to it (the entry, App and FinancesApp: see the patch)
# Everything else of the original is used as it is: its React components, the engine (packages/loot-core, built by its own Vite
# config) and the sync-server, which is the backend of both sides.
# <out-dir>/server.tgz: the standalone Next.js server with its static files and public/, and the sync-server with its production
# node_modules (an artifact upload drops hidden folders such as .next, so the server travels as one file; start-port.sh unpacks it).
set -euo pipefail
port="$(cd "${1:?port dir}" && pwd)"
out="$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)"
REPO=https://github.com/actualbudget/actual   # MIT, see packs/react-vite-to-nextjs/examples/LICENSE.md
PIN=e36b31a8112dd71a4a4f184c46db2e0331ca1220
NEXT_VERSION=16.5.1
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
src="$work/actual"
git clone -q --filter=blob:none "$REPO" "$src"
git -C "$src" checkout -q -f "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"
dc="$src/packages/desktop-client"
cp -R "$port/files/." "$dc/"
# paths in the patches are relative to packages/desktop-client; git apply would skip them silently from inside the folder
git -C "$src" apply --verbose --directory=packages/desktop-client "$port/patches/"*.patch
git -C "$src" diff --stat
test -n "$(git -C "$src" diff --name-only -- packages/desktop-client/src/components/FinancesApp.tsx)"
unset GITHUB_SHA COMMIT_REF REVIEW_ID BRANCH GITHUB_REF_TYPE
export NODE_OPTIONS="--max-old-space-size=6144" NEXT_TELEMETRY_DISABLED=1
yarn() { node "$src"/.yarn/releases/yarn-*.cjs "$@"; }
cd "$src"
yarn install --immutable
# the one new dependency of the client; the monthly fresh run takes the newest 16.x the registry's age gate allows
if [ "${RWA_FRESH:-0}" = 1 ]; then next_spec="next@^16"; else next_spec="next@$NEXT_VERSION"; fi
YARN_ENABLE_IMMUTABLE_INSTALLS=false yarn workspace @actual-app/web add "$next_spec"
cd "$dc"
export REACT_APP_BACKEND_WORKER_HASH="$(node next/stage-engine.mjs)"
echo "engine: kcab.worker.$REACT_APP_BACKEND_WORKER_HASH.js"
node "$src/node_modules/next/dist/bin/next" build --webpack
# the standalone server, plus what it does not copy itself: .next/static and public/
app="$work/out/web"
mkdir -p "$app"
cp -R .next/standalone/. "$app/"
mkdir -p "$app/packages/desktop-client/.next"
cp -R .next/static "$app/packages/desktop-client/.next/static"
cp -R public "$app/packages/desktop-client/public"
# the sync-server, as its Dockerfile packs it (production dependencies only, workspace links resolved)
cd "$src"
yarn workspace @actual-app/sync-server build
yarn workspaces focus @actual-app/sync-server --production
api="$work/out/sync-server"
mkdir -p "$api"
cp -R packages/sync-server/build "$api/build"
cp packages/sync-server/package.json "$api/package.json"
# @actual-app/web is a dependency only so that the server can find a web build; the port's is served by Next.js
rm -f node_modules/@actual-app/web
cp -RL node_modules "$api/node_modules"
mkdir -p "$api/node_modules/@actual-app/web" && echo '{"name":"@actual-app/web","version":"0.0.0-port"}' > "$api/node_modules/@actual-app/web/package.json"
tar -C "$work/out" -czf "$out/server.tgz" web sync-server
du -sh "$out/server.tgz"
