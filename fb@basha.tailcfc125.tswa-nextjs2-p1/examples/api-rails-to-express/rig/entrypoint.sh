#!/bin/sh
# Load the schema into the empty database, then serve with Puma (one process, four threads).
set -e
bundle exec rails db:schema:load >/dev/null
exec bundle exec puma -b "tcp://0.0.0.0:${PORT:-18231}" -w 0 -t 4:4
