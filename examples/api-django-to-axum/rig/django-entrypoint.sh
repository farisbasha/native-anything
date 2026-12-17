#!/bin/sh
# Fresh schema on every container start (the rig empties the database and recreates the container to reset), then serve.
set -e
python manage.py migrate --noinput >/dev/null
exec python manage.py runserver --noreload "0.0.0.0:${PORT:-18103}"
