#!/usr/bin/env bash
# Runs the original's own setup wizard over HTTP. Usage: setup.sh <base-url>   (base ends before /index.php)
set -euo pipefail
B="${1:?base}/index.php"
jar="$(mktemp)"; ua='Mozilla/5.0 (X11; Linux x86_64) rwa-setup'
tok() { awk '$6=="ip_csrf_cookie"{print $7}' "$jar"; }
get() { curl -sf -A "$ua" -b "$jar" -c "$jar" -o /dev/null "$B/$1"; }
post() { local p="$1"; shift; curl -sf -A "$ua" -b "$jar" -c "$jar" -o /dev/null -w "%{http_code} %{redirect_url}\n" "$B/$p" --data-urlencode "_ip_csrf=$(tok)" "$@"; }
get setup/language
post setup/language --data-urlencode ip_lang=english --data-urlencode btn_continue=1
get setup/prerequisites
post setup/prerequisites --data-urlencode btn_continue=1
get setup/configure_database
post setup/configure_database --data-urlencode btn_continue=1
get setup/install_tables
post setup/install_tables --data-urlencode btn_continue=1
get setup/upgrade_tables
post setup/upgrade_tables --data-urlencode btn_continue=1
get setup/create_user
post setup/create_user --data-urlencode user_name='Ada Admin' --data-urlencode user_email=admin@example.test \
  --data-urlencode user_password='proof-password-1' --data-urlencode user_passwordv='proof-password-1' \
  --data-urlencode user_type=1 --data-urlencode user_language=system --data-urlencode user_country=GB --data-urlencode btn_continue=1
get setup/calculation_info
post setup/calculation_info --data-urlencode btn_continue=1
curl -sf -A "$ua" -b "$jar" -c "$jar" -o /dev/null -w "complete %{http_code}\n" "$B/setup/complete"
rm -f "$jar"
