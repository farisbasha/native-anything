#!/usr/bin/env bash
# One MariaDB server for one side, on 127.0.0.1:<port>, its clock frozen for the application's user (init_connect sets the session
# timestamp, so NOW() and CURDATE() answer 2026-06-01 12:00:00 UTC, as PHP does under libfaketime). Same image on both sides.
#   db.sh start <name> <port> [dump.sql]   start (and load the dump into the database `ip`), wait until it answers
#   db.sh dump <name>                      write the database `ip` to stdout (no dates, rows by primary key)
#   db.sh dump-data <name>                 the same, rows only (no CREATE TABLE): what the port loads into its own schema
#   db.sh stop <name>
set -euo pipefail
IMAGE=mirror.gcr.io/library/mariadb:11.8@sha256:2b25eed044d8a905fc485627cd479a424b44561ae5f5a39b63cc3e89edbb20d8
FROZEN="2026-06-01 12:00:00"
cmd="${1:?start|dump|stop}"; name="${2:?name}"
case "$cmd" in
  start)
    port="${3:?port}"; dump="${4:-}"
    docker rm -f "$name" >/dev/null 2>&1 || true
    docker run -d --name "$name" --network host --tmpfs /var/lib/mysql:rw,size=1g \
      -e MARIADB_ROOT_PASSWORD=root -e MARIADB_DATABASE=ip -e MARIADB_USER=ip -e MARIADB_PASSWORD=ip -e TZ=UTC \
      "$IMAGE" --port="$port" --bind-address=127.0.0.1 --default-time-zone=+00:00 \
      "--init-connect=SET SESSION timestamp=UNIX_TIMESTAMP('$FROZEN')" >/dev/null
    for _ in $(seq 1 120); do
      docker exec "$name" mariadb -h127.0.0.1 -P"$port" -uip -pip -e 'select 1' ip >/dev/null 2>&1 && break
      sleep 0.5
    done
    docker exec "$name" mariadb -h127.0.0.1 -P"$port" -uip -pip -e 'select 1' ip >/dev/null
    # the proof's database comparison calls the client as `mysql`, a name MariaDB 11 images no longer ship
    docker exec "$name" sh -c 'command -v mysql >/dev/null || ln -s "$(command -v mariadb)" /usr/local/bin/mysql'
    [ -z "$dump" ] || docker exec -i "$name" mariadb -uroot -proot ip < "$dump"
    ;;
  dump) docker exec "$name" mariadb-dump -uroot -proot --skip-dump-date --skip-comments --order-by-primary ip ;;
  dump-data) docker exec "$name" mariadb-dump -uroot -proot --skip-dump-date --skip-comments --order-by-primary --no-create-info --skip-triggers --complete-insert ip ;;
  stop) docker rm -f "$name" >/dev/null 2>&1 || true ;;
  *) echo "db.sh start|dump|stop" >&2; exit 2 ;;
esac
