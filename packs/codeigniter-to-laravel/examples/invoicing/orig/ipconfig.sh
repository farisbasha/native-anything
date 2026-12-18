#!/usr/bin/env bash
# Writes <app>/ipconfig.php from the application's own ipconfig.php.example. Usage: ipconfig.sh <app-dir>
# Only the database name, user and password are set here; the address, the port, the encryption key and the cookie flag come from
# environment variables at run time (env.sh), which the application reads before this file (Dotenv, immutable).
set -euo pipefail
app="${1:?app dir}"
sed -e 's#^DB_USERNAME=.*#DB_USERNAME=ip#' -e 's#^DB_PASSWORD=.*#DB_PASSWORD=ip#' -e 's#^DB_DATABASE=.*#DB_DATABASE=ip#' \
  "$app/ipconfig.php.example" > "$app/ipconfig.php"
