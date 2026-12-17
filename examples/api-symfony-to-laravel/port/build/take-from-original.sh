#!/bin/sh
# Copies what the port takes from the original's pinned and built checkout (never committed to this repository):
#   - the compiled front-end (public/assets, favicon): the front-end build is not part of the port (PREREG.md, "Not counted");
#   - the icon set (assets/icons), the translation catalogues (translations/*.xlf) and the message catalogues of the Symfony
#     components the original takes its validation and security texts from;
#   - the data the original ships (data/database.sqlite), loaded by the port's seeder.
# Usage: take-from-original.sh <built-original-dir> <port-dir>
set -eu
orig=$1; port=$2
rm -rf "$port/public/assets" "$port/resources/icons" "$port/resources/translations"
mkdir -p "$port/resources/translations" "$port/database/seed"
cp -R "$orig/public/assets" "$port/public/assets"
cp "$orig/public/favicon.svg" "$orig/public/favicon.ico" "$orig/public/apple-touch-icon.png" "$orig/public/robots.txt" "$port/public/" 2>/dev/null || true
cp -R "$orig/assets/icons" "$port/resources/icons"
cp "$orig"/translations/*.xlf "$port/resources/translations/"
for f in "$orig"/vendor/symfony/validator/Resources/translations/validators.*.xlf; do cp "$f" "$port/resources/translations/$(basename "$f")"; done
for f in "$orig"/vendor/symfony/form/Resources/translations/validators.*.xlf; do cp "$f" "$port/resources/translations/$(basename "$f" | sed 's/^validators\./validators~form./')"; done
for f in "$orig"/vendor/symfony/security-core/Resources/translations/security.*.xlf; do cp "$f" "$port/resources/translations/$(basename "$f")"; done
cp "$orig/data/database.sqlite" "$port/database/seed/database.sqlite"
