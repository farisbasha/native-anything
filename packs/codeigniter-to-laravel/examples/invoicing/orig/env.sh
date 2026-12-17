#!/usr/bin/env bash
# Writes the environment of the original as a docker --env-file, the same in the build, the web proof and the API proof.
# Usage: env.sh <file> <app-port> <db-port> [base-url]
# IP_URL: the address the application writes into every link (default http://127.0.0.1:<app-port>).
# COOKIE_SECURE=false: the proof talks plain HTTP on 127.0.0.1; with the default (true) the session cookie is not sent back.
# SESS_SAVE_PATH=/tmp: the example file sets it empty, which the application reads as "no folder".
# ENCRYPTION_KEY: fixed, so a value encrypted in the seed decrypts on every run. The server clock is frozen by libfaketime.
set -euo pipefail
file="${1:?file}"; app_port="${2:?app port}"; db_port="${3:?db port}"; url="${4:-http://127.0.0.1:$app_port}"
cat > "$file" <<ENV
IP_URL=$url
DB_HOSTNAME=127.0.0.1
DB_PORT=$db_port
COOKIE_SECURE=false
SESS_SAVE_PATH=/tmp
ENCRYPTION_KEY=base64:cndhLXByb29mLWtleS0wMTIzNDU2Nzg5YWJjZGVmZ2g=
FAKETIME=2026-06-01 12:00:00
FAKETIME_DONT_RESET=1
LD_PRELOAD=/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1
ENV
