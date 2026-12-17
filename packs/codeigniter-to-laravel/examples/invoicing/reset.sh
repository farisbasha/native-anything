#!/usr/bin/env bash
# Puts a running side's database back to the seed (web-proof.json `reset`, before each capture run): failed sign-ins write rows.
# Usage: reset.sh original|port. The side's database container was started by its start script on the server port + 50.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
port="$(node -e 'console.log(require(process.argv[1])[process.argv[2] === "original" ? "originalServer" : "portServer"].port)' "$here/web-proof.json" "${1:?side}")"
docker exec "rwa-ci3-db-$port" sh -c 'mariadb -uroot -proot -e "DROP DATABASE ip; CREATE DATABASE ip" && mariadb -uroot -proot ip < /seed.sql'
