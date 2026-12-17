#!/usr/bin/env bash
# Builds the Symfony Demo original at its pinned commit. Usage: build-original.sh <out-dir>
# Leaves <out-dir>/app.tgz (the application with its production vendor/, compiled assets and a warm cache).
# Runs in the judge job (read-only token, no secrets). Third-party code pinned by SHA; Composer runs inside the PHP image.
# No source edit: configuration comes from environment variables only (APP_ENV, APP_SECRET), and the checkout is checked.
set -euo pipefail
REPO=https://github.com/symfony/demo      # MIT, LICENSE read: Copyright (c) 2015-present Fabien Potencier
PIN=8095ee63132d06faf494026ccd51e5c539da03d7   # tag v2.9.0, the last release on Symfony 7
here="$(cd "$(dirname "$0")" && pwd)"
out="$(mkdir -p "${1:?out dir}" && cd "$1" && pwd)"
src="$out.src"
[ -d "$src/.git" ] || git clone -q "$REPO" "$src"
git -C "$src" checkout -q "$PIN"
test "$(git -C "$src" rev-parse HEAD)" = "$PIN"
test -z "$(git -C "$src" status --porcelain)" || { echo "the original's checkout is not clean" >&2; exit 1; }
img="$("$here/php/image.sh")"
work="$(mktemp -d)"
git -C "$src" archive "$PIN" | tar -x -C "$work"
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -e APP_ENV=prod -e APP_DEBUG=0 -e APP_SECRET=rwa-proof-secret \
  -v "$work:/app" -w /app "$img" sh -ec '
    composer install --no-dev --classmap-authoritative --no-progress --no-scripts -q
    php bin/console importmap:install -q
    php bin/console sass:build -q
    php bin/console asset-map:compile -q
    php bin/console assets:install public -q
    php bin/console cache:warmup -q'
cp "$here/php/router.php" "$work/public/.rwa-router.php"
rm -f "$out/app.tgz"
tar -C "$work" -czf "$out/app.tgz" .
rm -rf "$work"
