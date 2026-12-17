#!/bin/sh
# Copies what the port takes from the original's pinned and built checkout (never committed to this repository):
#   - the compiled front-end (assets/, with the placeholders) and favicon.ico, served unchanged from public/;
#   - the English language lines (application/language/english: ip, custom, gateway) and CodeIgniter's form validation
#     messages (system/language/english/form_validation_lang.php), read by the port's trans();
#   - the country names (application/helpers/country-list), read by get_country_list().
# Usage: take-from-original.sh <built-original-dir> <port-dir>
set -eu
orig=$1; port=$2
rm -rf "$port/public/assets" "$port/resources/ci"
mkdir -p "$port/resources/ci/language/english"
cp -R "$orig/assets" "$port/public/assets"
cp "$orig/favicon.ico" "$port/public/favicon.ico"
for f in ip custom gateway; do cp "$orig/application/language/english/${f}_lang.php" "$port/resources/ci/language/english/"; done
cp "$orig/vendor/pocketarc/codeigniter/system/language/english/form_validation_lang.php" "$port/resources/ci/language/english/"
cp -R "$orig/application/helpers/country-list" "$port/resources/ci/country-list"
