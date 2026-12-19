#!/usr/bin/env bash
# Starts the built Laravel port on 127.0.0.1:<port> in the foreground (web-proof.json `portServer`). Usage: start-port.sh <built-dir> <port>
# <built-dir> holds image.tar.gz from build-port.sh. The site keeps the original's address (SITE_URL, baked in at build), as a
# real move keeps the domain. SIGTERM stops and removes the container.
set -euo pipefail
dist="$(cd "${1:?built dir}" && pwd)"
port="${2:?port}"
image="${RWA_PORT_IMAGE:-rwa-wp-laravel}"
name="${RWA_PORT_NAME:-rwa-wp-laravel-web}"
docker image inspect "$image" >/dev/null 2>&1 || docker load -q -i "$dist/image.tar.gz" >/dev/null
docker rm -f "$name" >/dev/null 2>&1 || true
trap 'docker rm -f "$name" >/dev/null 2>&1; exit 0' TERM INT EXIT
docker run -d --name "$name" -p "127.0.0.1:$port:80" "$image" >/dev/null
docker logs -f "$name" &
wait
