#!/usr/bin/env bash
# Builds the Actual Budget original at its pinned commit. Usage: build-original.sh <out-dir>
# Third-party code, pinned by SHA. Installed with the repository's own Yarn and its own policy (.yarnrc.yml: install scripts off
# except the packages it lists). No source edit.
# <out-dir>/web    the browser build of packages/desktop-client (what the sync-server serves)
# <out-dir>/seed.tgz   the committed sync-server data folder (seed/server-data.tgz: one made-up budget, made by seed/make-seed.sh)
# The sync-server and the API package stay in <out-dir>.src (start-original.sh runs the server from there).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
REPO=https://github.com/actualbudget/actual   # MIT, see packs/react-vite-to-nextjs/examples/LICENSE.md
PIN=e36b31a8112dd71a4a4f184c46db2e0331ca1220
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
[ -d "$src/.git" ] || git clone -q --filter=blob:none "$REPO" "$src"
git -C "$src" checkout -q -f "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"
test -z "$(git -C "$src" status --porcelain --untracked-files=no)"   # untouched
# the runner's commit must not end up in the app's version string; no review-app build
unset GITHUB_SHA COMMIT_REF REVIEW_ID BRANCH GITHUB_REF_TYPE
export NODE_OPTIONS="--max-old-space-size=6144"
(
  cd "$src"
  node .yarn/releases/yarn-*.cjs install --immutable
  # English only: the translations live in another, unpinned repository
  node .yarn/releases/yarn-*.cjs build:browser --skip-translations
  node .yarn/releases/yarn-*.cjs workspace @actual-app/sync-server build
  node .yarn/releases/yarn-*.cjs build:api
)
rm -rf "$out" && mkdir -p "$out"
cp -R "$src/packages/desktop-client/build" "$out/web"
cp "$here/seed/server-data.tgz" "$out/seed.tgz"
